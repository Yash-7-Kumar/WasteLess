import { Link } from "react-router-dom";
import { BarChart3, PencilLine, ChevronRight } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { CARD_CLASS } from "@/lib/utils";
import PageShell from "./PageShell";

const ACTIONS = [
  {
    to: "/predict",
    label: "Get Prediction",
    icon: BarChart3,
    hint: "Forecast a meal's headcount",
  },
  {
    to: "/enter-data",
    label: "Enter Data",
    icon: PencilLine,
    hint: "Record actual headcounts",
  },
];

export default function ChooseAction() {
  return (
    <PageShell>
      <Card className={CARD_CLASS}>
        <CardHeader className="gap-2 text-center">
          <CardTitle className="text-3xl font-bold">
            What would you like to do?
          </CardTitle>
          <CardDescription className="mx-auto max-w-md text-base">
            Predictions are built from the headcounts you have entered, so enter
            any missing days first.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-4">
            {ACTIONS.map(({ to, label, icon: Icon, hint }) => (
              <Link
                key={to}
                to={to}
                className="group flex flex-col items-center justify-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-6 py-10 transition
                           hover:border-emerald-300 hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 group-hover:bg-emerald-200 transition">
                  <Icon className="h-6 w-6 text-emerald-600" />
                </div>
                <span className="text-xl font-semibold text-gray-900">
                  {label}
                </span>
                <span className="flex items-center text-sm text-gray-500">
                  {hint}
                  <ChevronRight className="h-3.5 w-3.5 ml-0.5 opacity-0 group-hover:opacity-100 transition" />
                </span>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}
