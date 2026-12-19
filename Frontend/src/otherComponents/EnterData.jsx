import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, Save } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Field,
  FieldLabel,
  FieldError,
  FieldGroup,
} from "@/components/ui/field";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { CARD_CLASS, cn, formatIsoDate, parseDmy } from "@/lib/utils";
import api from "../urlServices.js";
import DateField from "./DateField";
import PageShell from "./PageShell";
import { MEAL_TYPES, getMeal } from "./StudentCount";

// A meal can be left blank; if filled it must be a whole number.
const optionalCount = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || (/^\d+$/.test(val) && Number(val) <= 12000),
    "Enter a whole number between 0 and 12000",
  );

const schema = z.object({
  date: z
    .string()
    .min(1, "Pick a date")
    .refine((val) => parseDmy(val) !== null, "Enter a valid date as dd/mm/yy"),
  ...Object.fromEntries(MEAL_TYPES.map((m) => [m.key, optionalCount])),
});

const BackButton = () => (
  <Link
    to="/choose"
    className="mb-3 inline-flex w-fit items-center gap-1.5 justify-self-start text-sm font-medium text-gray-500 hover:text-gray-900"
  >
    <ArrowLeft className="h-4 w-4" />
    Back
  </Link>
);

const SavedCard = ({ saved, onReset }) => (
  <Card className={CARD_CLASS}>
    <CardHeader className="text-center space-y-3">
      <div className="text-left">
        <BackButton />
      </div>
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
        <CheckCircle2 className="h-7 w-7 text-emerald-600" />
      </div>
      <CardTitle className="text-3xl font-bold">Data saved</CardTitle>
      <CardDescription className="text-base">
        Headcounts recorded for {formatIsoDate(saved.date)}.
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-6">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-5">
        {Object.entries(saved.saved).map(([key, count]) => {
          const meal = getMeal(key);
          const Icon = meal.icon;
          return (
            <div
              key={key}
              className="flex items-center justify-between py-2 text-lg"
            >
              <span className="flex items-center gap-2 font-medium text-gray-700">
                <Icon className="h-5 w-5 text-emerald-600" />
                {meal.label}
              </span>
              <span className="font-bold text-gray-900">{count}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-12 w-full border-2 text-base sm:flex-1"
          onClick={onReset}
        >
          Enter more data
        </Button>
        <Link
          to="/predict"
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-12 w-full bg-emerald-600 text-base text-white hover:bg-emerald-700 sm:flex-1",
          )}
        >
          Get Prediction
        </Link>
      </div>
    </CardContent>
  </Card>
);

function DataForm({ onSaved }) {
  const [apiError, setApiError] = useState(null);

  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      date: "",
      ...Object.fromEntries(MEAL_TYPES.map((m) => [m.key, ""])),
    },
  });

  const onSubmit = async (values) => {
    setApiError(null);

    const payload = { entry_date: parseDmy(values.date) };
    for (const { key } of MEAL_TYPES) {
      if (values[key] !== "") payload[key] = Number(values[key]);
    }
    if (Object.keys(payload).length === 1) {
      return setApiError("Enter at least one meal count.");
    }

    try {
      const res = await api.post("/data", payload);
      onSaved(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setApiError(
        typeof detail === "string"
          ? detail
          : "Something went wrong. Please try again.",
      );
    }
  };

  return (
    <Card className={CARD_CLASS}>
      <CardHeader className="gap-2">
        <BackButton />
        <CardTitle className="text-3xl font-bold">Enter Data</CardTitle>
        <CardDescription className="text-base">
          Record the actual headcounts for a date. Leave a meal blank to skip
          it. Entering a date again replaces its earlier counts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FieldGroup className="gap-6">
            <DateField control={control} label="Date" />

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {MEAL_TYPES.map(({ key, label, icon: Icon }) => (
                <Controller
                  key={key}
                  name={key}
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor={key}
                        className="flex items-center gap-2 text-base font-medium"
                      >
                        <Icon className="h-4 w-4 text-emerald-600" />
                        {label}
                      </FieldLabel>
                      <Input
                        {...field}
                        id={key}
                        type="number"
                        inputMode="numeric"
                        placeholder="e.g. 120"
                        className="h-12 text-base"
                        aria-invalid={fieldState.invalid}
                      />
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              ))}
            </div>

            <Button
              type="submit"
              disabled={formState.isSubmitting}
              className="h-12 w-full gap-2 bg-emerald-600 text-base hover:bg-emerald-700"
              size="lg"
            >
              <Save className="w-5 h-5" />
              {formState.isSubmitting ? "Saving..." : "Save Data"}
            </Button>
          </FieldGroup>
        </form>

        {apiError && (
          <p className="mt-6 rounded-lg border border-red-100 bg-red-50 px-5 py-4 text-center text-base leading-relaxed text-red-600">
            {apiError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function EnterData() {
  const [saved, setSaved] = useState(null);

  return (
    <PageShell>
      {saved ? (
        <SavedCard saved={saved} onReset={() => setSaved(null)} />
      ) : (
        <DataForm onSaved={setSaved} />
      )}
    </PageShell>
  );
}
