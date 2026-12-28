"use client";

import { useState } from "react";
import { QuestionType, type QuestionResult } from "@pkka/api";
import { answerShare, formatAnswerCount, questionTypeLabel } from "@pkka/domain";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TEXT_ANSWERS_SHOWN = 5;

type SurveyQuestionResultProps = {
  result: QuestionResult;
  number: number;
};

/** Shares are of the people who answered this question, since an optional one can be skipped. */
export function SurveyQuestionResult({ result, number }: SurveyQuestionResultProps) {
  const [showAllText, setShowAllText] = useState(false);
  const textAnswers = result.textAnswers ?? [];
  const shownTextAnswers = showAllText ? textAnswers : textAnswers.slice(0, TEXT_ANSWERS_SHOWN);

  return (
    // A grid is a table, so it takes the full width of the results.
    <Card className={cn("gap-5 px-6 py-6", result.type === QuestionType.GRID && "lg:col-span-2")}>
      <div className="space-y-2">
        <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
          Pytanie {number} · {questionTypeLabel(result.type)}
          {result.required ? "" : " · Opcjonalne"}
        </p>
        <h3 className="font-heading text-foreground text-lg leading-snug font-semibold break-words">
          {result.content}
        </h3>
        <p className="text-muted-foreground text-sm">{formatAnswerCount(result.answerCount)}</p>
      </div>

      {result.type === QuestionType.GRID ? (
        <GridResult result={result} />
      ) : result.type === QuestionType.TEXT ? (
        textAnswers.length === 0 ? (
          <p className="text-muted-foreground text-sm">Brak odpowiedzi.</p>
        ) : (
          <div className="space-y-3">
            <ul className="space-y-2">
              {shownTextAnswers.map((answer, index) => (
                <li
                  key={index}
                  className="bg-muted dark:bg-background text-foreground rounded-lg px-4 py-3 text-sm break-words whitespace-pre-line"
                >
                  {answer}
                </li>
              ))}
            </ul>
            {textAnswers.length > TEXT_ANSWERS_SHOWN ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="-ml-2"
                aria-expanded={showAllText}
                onClick={() => setShowAllText((prev) => !prev)}
              >
                {showAllText
                  ? "Pokaż mniej"
                  : `Pokaż wszystkie (${formatAnswerCount(textAnswers.length)})`}
              </Button>
            ) : null}
          </div>
        )
      ) : (
        <ul className="space-y-4">
          {(result.optionCounts ?? []).map((option) => {
            const percent = answerShare(option.count, result.answerCount);
            return (
              <li key={option.optionId} className="space-y-2">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-foreground min-w-0 break-words">{option.label}</span>
                  <span className="text-foreground shrink-0 font-semibold tabular-nums">
                    {option.count}{" "}
                    <span className="text-muted-foreground font-normal">({percent}%)</span>
                  </span>
                </div>
                <div className="bg-chart-1/15 h-2 w-full overflow-hidden rounded-full" aria-hidden>
                  <div
                    className="bg-chart-1 h-full rounded-full"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/**
 * Rows by columns; each cell is the share of the people who answered that row and picked that
 * column. An optional grid can be answered for some rows only.
 */
function GridResult({ result }: { result: QuestionResult }) {
  const rows = result.rowResults ?? [];
  const columns = rows[0]?.optionCounts ?? [];

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-fit border-collapse text-sm">
        <thead>
          <tr>
            <th scope="col" className="sr-only">
              Wiersz
            </th>
            {columns.map((column) => (
              <th
                key={column.optionId}
                scope="col"
                className="text-muted-foreground px-2 pb-3 text-center text-xs font-medium"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.rowId} className="border-border border-t">
              <th
                scope="row"
                className="text-foreground py-3 pr-4 text-left font-normal break-words"
              >
                {row.label}
              </th>
              {row.optionCounts.map((cell) => {
                const rowAnswers = row.optionCounts.reduce((sum, option) => sum + option.count, 0);
                const percent = answerShare(cell.count, rowAnswers);
                return (
                  <td
                    key={cell.optionId}
                    className="px-2 py-3 text-center tabular-nums"
                    // The darker the cell, the more people picked it.
                    style={{
                      backgroundColor: `color-mix(in srgb, var(--color-chart-1) ${percent * 0.4}%, transparent)`,
                    }}
                  >
                    <span className="text-foreground font-semibold">{cell.count}</span>{" "}
                    <span className="text-muted-foreground text-xs">({percent}%)</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
