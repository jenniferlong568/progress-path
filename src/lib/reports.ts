import type { Report, ReportingPeriod } from "./types";
import { uid } from "./store";
import { todayISO } from "./dates";

/** A new draft report with no text yet; the report page fills it in from data. */
export function newReport(studentId: string, goalIds: string[], period: ReportingPeriod): Report {
  return {
    id: uid("r"), studentId, title: `${period.name} progress report`, periodId: period.id,
    start: period.start, end: period.end, goalIds, sections: [], familyFriendly: false,
    status: "draft", updatedAt: todayISO(),
  };
}
