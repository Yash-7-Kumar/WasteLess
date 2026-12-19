from fastapi import FastAPI, Depends, HTTPException
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
import os
import asyncio
from typing import Literal
from dotenv import load_dotenv
from sqlmodel import SQLModel, Field, select
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy import text, delete
from datetime import date, timedelta
import pandas as pd

load_dotenv()

echo = os.getenv("ENV") != "production"
DATABASE_URL = os.getenv("DATABASE_URL_backend")
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")

engine = create_async_engine(DATABASE_URL, echo=echo)
SessionLocal = sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

Meal = Literal["breakfast", "lunch", "snack", "dinner"]

COLUMN_FOR = {
    "breakfast": "Breakfast",
    "lunch": "Lunch",
    "snack": "Evening_Snacks",
    "dinner": "Dinner",
}


# Rolling features look back this many days, so every one of them must have a
# recorded count before a prediction can be made.
HISTORY_DAYS = 28

async def get_db():
    async with SessionLocal() as session:
        yield session


class MealInput(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    meal: str = Field(index=True)
    count: int = Field(..., ge=0, le=12000)
    input_at: date = Field(...)


class MealPrediction(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    input_id: int = Field(foreign_key="mealinput.id")
    meal: str = Field(index=True)
    predicted_for: date = Field(...)
    count_XGB: int = Field(..., ge=10, le=12000)
    count_LGBM: int = Field(..., ge=10, le=12000)
    count_CB: int = Field(..., ge=10, le=12000)
    count_EN: int = Field(..., ge=10, le=12000)


class MealDataRequest(SQLModel):
    """Actual headcounts for one date. Meals left out are not touched."""

    entry_date: date
    breakfast: int | None = Field(default=None, ge=0, le=12000)
    lunch: int | None = Field(default=None, ge=0, le=12000)
    snack: int | None = Field(default=None, ge=0, le=12000)
    dinner: int | None = Field(default=None, ge=0, le=12000)


class PredictRequest(SQLModel):
    target_date: date


def fmt(d: date) -> str:
    return d.strftime("%d/%m/%y")


def date_runs(days: list[date]) -> list[tuple[date, date]]:
    """Group sorted dates into (first, last) runs of consecutive days."""
    runs: list[tuple[date, date]] = []
    for d in days:
        if runs and d - runs[-1][1] == timedelta(days=1):
            runs[-1] = (runs[-1][0], d)
        else:
            runs.append((d, d))
    return runs


def fmt_run(run: tuple[date, date]) -> str:
    first, last = run
    return fmt(first) if first == last else f"{fmt(first)} to {fmt(last)}"


def missing_history(df_master: pd.DataFrame, column: str, target: pd.Timestamp) -> list[date]:
    """Days in the look-back window before `target` that have no count for this meal."""
    window = pd.date_range(target - pd.Timedelta(days=HISTORY_DAYS), target - pd.Timedelta(days=1))
    recorded = set(df_master.loc[df_master[column].notna(), "Date"])
    return [d.date() for d in window if d not in recorded]


def run_model(meal: str, target_date: date) -> dict:
    from pred_sys.main.db import get_calendar_df, get_raw_history_df
    from pred_sys.main.main import predict_for
    from pred_sys.main.feature_engineering import build_master

    raw_df = get_raw_history_df()
    calendar = get_calendar_df()
    df_master = build_master(raw_df, calendar)

    result = predict_for(meal, df_master, target_date)

    target = pd.Timestamp(target_date)
    if result.get("status") == "blocked":
        result["missing_dates"] = missing_history(df_master, meal, target)
        result["history_starts"] = df_master["Date"].min().date()
        recorded = df_master.loc[
            df_master[meal].notna() & (df_master["Date"] < target), "Date"
        ]
        result["last_recorded"] = recorded.max().date() if not recorded.empty else None
    else:
        previous = df_master.loc[df_master["Date"] == target - pd.Timedelta(days=1), meal]
        result["based_on_count"] = int(previous.iloc[0])
    return result


def blocked_detail(column: str, target: date, result: dict) -> str:
    label = column.replace("_", " ").lower()
    reason = result.get("reason", "")

    if reason.startswith("no row for"):
        return (
            f"{fmt(target)} is outside the dates this app has data rows for, "
            "so it can't be predicted. Pick a different date."
        )
    if reason.startswith("calendar has no entry"):
        return (
            f"The academic calendar has no entry for {fmt(target)}, "
            "so it can't be predicted. Pick a different date."
        )

    starts = result.get("history_starts")
    if starts and target - timedelta(days=HISTORY_DAYS) < starts:
        earliest = starts + timedelta(days=HISTORY_DAYS)
        return (
            f"{fmt(target)} needs {HISTORY_DAYS} days of recorded {label} data "
            f"before it, but the data only starts on {fmt(starts)}. "
            f"Pick {fmt(earliest)} or later."
        )

    runs = date_runs(result.get("missing_dates") or [])
    if not runs:
        return f"Can't predict {label} for {fmt(target)}: {reason}. Enter the missing data first."

    parts = []
    # A gap that runs right up to the day before the target means entry stopped.
    if runs[-1][1] == target - timedelta(days=1):
        last = result.get("last_recorded")
        parts.append(
            f"No {label} data after {fmt(last)}."
            if last
            else f"No {label} data has been entered yet."
        )
        runs = runs[:-1]
    if runs:
        shown = ", ".join(fmt_run(r) for r in runs[:3])
        extra = f" and {len(runs) - 3} more" if len(runs) > 3 else ""
        lead = "Also missing" if parts else f"Missing {label} data for"
        parts.append(f"{lead}: {shown}{extra}.")

    return (
        f"Can't predict {label} for {fmt(target)}. "
        + " ".join(parts)
        + " Enter the missing data first."
    )


HEADCOUNT_TABLE = "08_2026"


async def save_meal_count(
    db: AsyncSession, column: str, count: int, target: date
) -> None:
    result = await db.execute(
        text(f'UPDATE "{HEADCOUNT_TABLE}" SET "{column}" = :count WHERE "Date" = :d'),
        {"count": count, "d": target},
    )
    if result.rowcount == 0:
        raise HTTPException(
            status_code=404,
            detail=f"No data row exists for {fmt(target)}. Pick a different date.",
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        print("Database connection successful.")
        async with engine.begin() as conn:
            await conn.run_sync(SQLModel.metadata.create_all)
        print("Database tables initialized.")
    except Exception as e:
        print(f"Database connection failed: {e}")

    yield
    await engine.dispose()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/predict/{meal}")
async def predict_meal(
    meal: Meal, data: PredictRequest, db: AsyncSession = Depends(get_db)
):
    column = COLUMN_FOR[meal]
    target = data.target_date

    existing = await db.exec(
        select(MealPrediction).where(
            MealPrediction.meal == column,
            MealPrediction.predicted_for == target,
        )
    )
    prediction = existing.first()
    if prediction:
        return {meal: prediction.count_EN, "date": target.isoformat()}

    predicted = await asyncio.to_thread(run_model, column, target)
    if predicted.get("status") == "blocked":
        raise HTTPException(
            status_code=409, detail=blocked_detail(column, target, predicted)
        )

    # Link the prediction to the count it was based on (the previous day's entry).
    previous_day = target - timedelta(days=1)
    result = await db.exec(
        select(MealInput)
        .where(MealInput.meal == column, MealInput.input_at == previous_day)
        .order_by(MealInput.id.desc())
    )
    input_row = result.first()
    if input_row is None:
        input_row = MealInput(
            meal=column, count=predicted["based_on_count"], input_at=previous_day
        )
        db.add(input_row)
        await db.flush()

    db.add(
        MealPrediction(
            input_id=input_row.id,
            meal=column,
            predicted_for=predicted.get("target_date"),
            count_XGB=int(predicted.get("xgb")),
            count_LGBM=int(predicted.get("lgbm")),
            count_CB=int(predicted.get("cb")),
            count_EN=int(predicted.get("ensemble")),
        )
    )
    await db.commit()

    return {meal: int(predicted.get("ensemble")), "date": target.isoformat()}


@app.post("/data")
async def enter_data(data: MealDataRequest, db: AsyncSession = Depends(get_db)):
    counts = {
        meal: getattr(data, meal)
        for meal in COLUMN_FOR
        if getattr(data, meal) is not None
    }
    if not counts:
        raise HTTPException(status_code=422, detail="Enter at least one meal count.")

    next_day = data.entry_date + timedelta(days=1)
    for meal, count in counts.items():
        column = COLUMN_FOR[meal]
        await save_meal_count(db, column, count, data.entry_date)
        db.add(MealInput(meal=column, count=count, input_at=data.entry_date))
        # A forecast for the next day was built on the old count, so drop it
        # and let it be recomputed on the next request.
        await db.execute(
            delete(MealPrediction).where(
                MealPrediction.meal == column,
                MealPrediction.predicted_for == next_day,
            )
        )
    await db.commit()

    return {"date": data.entry_date.isoformat(), "saved": counts}
