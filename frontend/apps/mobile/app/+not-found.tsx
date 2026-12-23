import { ScreenState, goToNews } from "@/components/ui/screen-state";
import { View } from "react-native";

export default function NotFoundScreen() {
  return (
    <View className="bg-background flex-1">
      <ScreenState kind="not-found" onBack={goToNews} />
    </View>
  );
}
