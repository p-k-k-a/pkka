import { ChoiceMark } from "@/components/ui/choice-mark";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";
import { QuestionType, type SurveyQuestionResponse } from "@pkka/api";
import {
  SURVEY_TEXT_ANSWER_MAX,
  gridChoices,
  questionTypeHint,
  selectedOptionIds,
  setGridChoice,
  toggleSelectedOption,
} from "@pkka/domain";
import { Pressable, View, type LayoutChangeEvent } from "react-native";

const CHOICE = "border-muted-foreground/25 dark:border-input bg-background";
const CHOICE_SELECTED = "border-primary bg-primary/15";

type AnswerUpdate = (previous: string) => string;

type SurveyQuestionFieldProps = {
  question: SurveyQuestionResponse;
  number: number;
  value: string;
  onChange: (update: AnswerUpdate) => void;
  error?: string;
  disabled: boolean;
  onLayout: (event: LayoutChangeEvent) => void;
};

export function SurveyQuestionField({
  question,
  number,
  value,
  onChange,
  error,
  disabled,
  onLayout,
}: SurveyQuestionFieldProps) {
  return (
    <View className="gap-4" onLayout={onLayout}>
      <View className="gap-1">
        <View className="flex-row gap-2">
          <Text className="font-heading text-accent text-lg font-semibold leading-snug">
            {number}.
          </Text>
          <Text
            role="heading"
            aria-level="2"
            className="font-heading text-foreground flex-1 text-lg font-semibold leading-snug"
          >
            {question.content}
            {question.required ? (
              <Text className="font-heading text-destructive text-lg font-semibold">
                {"\u00A0*"}
              </Text>
            ) : null}
          </Text>
        </View>
        <Text className="text-muted-foreground text-xs">{questionTypeHint(question.type)}</Text>
      </View>

      {question.type === QuestionType.TEXT ? (
        <Input
          value={value}
          onChangeText={(text) => onChange(() => text)}
          editable={!disabled}
          multiline
          maxLength={SURVEY_TEXT_ANSWER_MAX}
          placeholder="Twoja odpowiedź"
          accessibilityLabel={question.content}
          className="h-32 py-3"
          style={{ textAlignVertical: "top" }}
        />
      ) : question.type === QuestionType.GRID ? (
        <SurveyGrid
          question={question}
          value={value}
          onChange={onChange}
          disabled={disabled}
          showMissing={error !== undefined}
        />
      ) : (
        <SurveyChoices question={question} value={value} onChange={onChange} disabled={disabled} />
      )}

      {error ? <Text className="text-destructive text-xs font-semibold">{error}</Text> : null}
    </View>
  );
}

type AnswerControlProps = Pick<
  SurveyQuestionFieldProps,
  "question" | "value" | "onChange" | "disabled"
>;

function SurveyChoices({ question, value, onChange, disabled }: AnswerControlProps) {
  const multiple = question.type === QuestionType.MULTI_CHOICE;
  const selectedIds = selectedOptionIds(value);

  return (
    <View role={multiple ? "group" : "radiogroup"} className="gap-2">
      {(question.options ?? []).map((option) => {
        const selected = selectedIds.includes(option.id);
        return (
          <Pressable
            key={option.id}
            role={multiple ? "checkbox" : "radio"}
            aria-checked={selected}
            disabled={disabled}
            onPress={() =>
              onChange((previous) =>
                multiple
                  ? toggleSelectedOption(
                      previous,
                      option.id,
                      !selectedOptionIds(previous).includes(option.id),
                    )
                  : option.id,
              )
            }
            className={cn(
              "min-h-12 flex-row items-center gap-3 rounded-lg border px-4 py-3",
              selected ? CHOICE_SELECTED : CHOICE,
            )}
          >
            <ChoiceMark selected={selected} multiple={multiple} />
            <Text className="text-foreground flex-1 text-sm">{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SurveyGrid({
  question,
  value,
  onChange,
  disabled,
  showMissing,
}: AnswerControlProps & { showMissing: boolean }) {
  const choices = gridChoices(value);

  return (
    <View className="gap-5">
      {(question.rows ?? []).map((row) => {
        const missing = showMissing && choices[row.id] === undefined;
        return (
          <View key={row.id} role="radiogroup" accessibilityLabel={row.label} className="gap-2">
            <Text
              className={cn(
                "text-sm font-semibold",
                missing ? "text-destructive" : "text-foreground",
              )}
            >
              {row.label}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(question.options ?? []).map((option) => {
                const selected = choices[row.id] === option.id;
                return (
                  <Pressable
                    key={option.id}
                    role="radio"
                    aria-checked={selected}
                    accessibilityLabel={`${row.label}: ${option.label}`}
                    disabled={disabled}
                    onPress={() =>
                      onChange((previous) => setGridChoice(previous, row.id, option.id))
                    }
                    className={cn(
                      "min-h-12 min-w-12 max-w-full grow items-center justify-center rounded-lg border px-3 py-2",
                      selected ? CHOICE_SELECTED : CHOICE,
                    )}
                  >
                    <Text
                      className={cn(
                        "text-foreground text-center text-sm",
                        selected && "font-semibold",
                      )}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}
