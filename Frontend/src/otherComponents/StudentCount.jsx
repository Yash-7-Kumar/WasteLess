import { useState } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Calculator,
  CheckCircle2,
  Coffee,
  UtensilsCrossed,
  Cookie,
  Moon,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { CARD_CLASS, formatIsoDate, parseDmy } from "@/lib/utils";
import api from "../urlServices.js";
import DateField from "./DateField";
import PageShell from "./PageShell";

export const MEAL_TYPES = [
  { key: "breakfast", label: "Breakfast", icon: Coffee, hint: "Morning meal" },
  {
    key: "lunch",
    label: "Lunch",
    icon: UtensilsCrossed,
    hint: "Afternoon meal",
  },
  { key: "snack", label: "Snack", icon: Cookie, hint: "Evening snacks" },
  { key: "dinner", label: "Dinner", icon: Moon, hint: "Night meal" },
];

export const getMeal = (key) => MEAL_TYPES.find((m) => m.key === key);

const dateSchema = z.object({
  date: z
    .string()
    .min(1, "Pick a date")
    .refine((val) => parseDmy(val) !== null, "Enter a valid date as dd/mm/yy"),
});

const BackButton = () => (
  <Link
    to="/predict"
    className="mb-3 inline-flex w-fit items-center gap-1.5 justify-self-start text-sm font-medium text-gray-500 hover:text-gray-900"
  >
    <ArrowLeft className="h-4 w-4" />
    Change meal
  </Link>
);

const MealResultCard = ({ meal, count, date, onReset }) => {
  const Icon = meal.icon;
  return (
    <Card className={CARD_CLASS}>
      <CardHeader className="text-center space-y-3">
        <div className="text-left">
          <BackButton />
        </div>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="h-7 w-7 text-emerald-600" />
        </div>
        <CardTitle className="text-3xl font-bold">
          {meal.label} Prediction
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-12">
          <Icon className="h-7 w-7 text-emerald-600" />
          <span className="text-base font-medium text-gray-500">
            {meal.label}
          </span>
          <span className="text-6xl font-bold text-gray-900">{count}</span>
          <span className="text-sm text-gray-500">
            students expected on {formatIsoDate(date)}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="mt-5 h-12 w-full border-2 text-base"
          onClick={onReset}
        >
          Predict another date
        </Button>
      </CardContent>
    </Card>
  );
};

function PredictForm({ onSubmit, apiError, missingData, submitLabel }) {
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(dateSchema),
    mode: "onTouched",
    defaultValues: { date: "" },
  });

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup className="gap-6">
          <DateField control={control} label="Date to predict" />

          <Button
            type="submit"
            disabled={formState.isSubmitting}
            className="h-12 w-full gap-2 bg-emerald-600 text-base hover:bg-emerald-700"
            size="lg"
          >
            <Calculator className="w-5 h-5" />
            {formState.isSubmitting ? "Predicting..." : submitLabel}
          </Button>
        </FieldGroup>
      </form>

      {apiError && (
        <div className="mt-6 space-y-3 rounded-lg border border-red-100 bg-red-50 px-5 py-4 text-center">
          <p className="text-base leading-relaxed text-red-600">{apiError}</p>
          {missingData && (
            <Link
              to="/enter-data"
              className="inline-block text-base font-medium text-emerald-600 underline underline-offset-2 hover:text-emerald-700"
            >
              Enter the missing data
            </Link>
          )}
        </div>
      )}
    </>
  );
}

function MealPage({ mealKey }) {
  const meal = getMeal(mealKey);

  const [prediction, setPrediction] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [missingData, setMissingData] = useState(false);

  const onSubmit = async (values) => {
    setApiError(null);
    setMissingData(false);
    try {
      const res = await api.post(`/predict/${mealKey}`, {
        target_date: parseDmy(values.date),
      });
      setPrediction(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setApiError(
        typeof detail === "string"
          ? detail
          : "Something went wrong. Please try again.",
      );
      // 409 = the backend is missing data it needs for this date.
      setMissingData(err.response?.status === 409);
    }
  };

  if (prediction)
    return (
      <PageShell>
        <MealResultCard
          meal={meal}
          count={prediction[meal.key]}
          date={prediction.date}
          onReset={() => setPrediction(null)}
        />
      </PageShell>
    );

  return (
    <PageShell>
      <Card className={CARD_CLASS}>
        <CardHeader className="gap-2">
          <BackButton />
          <CardTitle className="text-3xl font-bold">
            {meal.label} Prediction
          </CardTitle>
          <CardDescription className="text-base">
            Pick the date you want a {meal.label.toLowerCase()} forecast for. It
            is built from the headcounts entered for the days before it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PredictForm
            onSubmit={onSubmit}
            apiError={apiError}
            missingData={missingData}
            submitLabel={`Predict ${meal.label} Count`}
          />
        </CardContent>
      </Card>
    </PageShell>
  );
}

export default function StudentCount() {
  const { meal } = useParams();

  if (!getMeal(meal)) return <Navigate to="/predict" replace />;

  return <MealPage key={meal} mealKey={meal} />;
}
