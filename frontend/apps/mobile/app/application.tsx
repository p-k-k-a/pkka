import { ApplicationForm } from "@/components/application/application-form";
import { StackHeader } from "@/components/ui/stack-header";
import { View } from "react-native";

export default function ApplicationScreen() {
  return (
    <View className="flex-1 bg-background">
      <StackHeader title="Klub Alumnów WI AGH" />
      <ApplicationForm />
    </View>
  );
}
