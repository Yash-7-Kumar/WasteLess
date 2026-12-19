import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { CARD_CLASS } from "@/lib/utils";
import PageShell from "./PageShell";
import { MEAL_TYPES } from "./StudentCount";

export default function MealSelect() {
  return (
    <PageShell>
      <Card className={CARD_CLASS}>
        <CardHeader className="gap-2 text-center">
          <CardTitle className="text-3xl font-bold">
            Which meal do you need?
          </CardTitle>
          <CardDescription className="mx-auto max-w-md text-base">
            Select a meal to get its predicted headcount for a date you choose.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-4">
            {MEAL_TYPES.map(({ key, label, icon: Icon, hint }) => (
              <Link
                key={key}
                to={`/predict/${key}`}
                className="group flex flex-col items-center justify-center gap-3 rounded-xl border border-gray-100 bg-gray-50 px-6 py-9 transition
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
