import { SurveyCard } from "@/components/surveys/survey-card";
import { StackHeader } from "@/components/ui/stack-header";
import { PagedList } from "@/components/ui/paged-list";
import { PageHeader } from "@/components/ui/page-header";
import { useHeaderScroll } from "@/lib/header-scroll";
import { useActiveSurveys } from "@/lib/surveys";
import { View } from "react-native";

export function SurveysList() {
  const { surveys, query } = useActiveSurveys();
  const scroll = useHeaderScroll();

  return (
    <View className="bg-background flex-1">
      <StackHeader title="Ankiety" scroll={scroll} />
      <PagedList
        query={query}
        items={surveys}
        renderItem={(survey) => <SurveyCard survey={survey} />}
        scroll={scroll}
        header={
          <PageHeader
            scroll={scroll}
            description="Wypełnij ankietę i pomóż nam tworzyć Klub Alumnów taki, jakiego potrzebujesz."
          />
        }
        errorText="Nie udało się załadować ankiet."
        emptyText="Nie masz teraz żadnych ankiet do wypełnienia. Nowe pojawią się tutaj."
      />
    </View>
  );
}
