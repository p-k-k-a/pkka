import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useContactToggle } from "@/lib/contacts";
import { useThemeColors } from "@/lib/theme";
import { UserMinus, UserPlus } from "lucide-react-native";

type ContactToggleButtonProps = {
  alumnId: string;
  isContact: boolean;
};

export function ContactToggleButton({ alumnId, isContact }: ContactToggleButtonProps) {
  const theme = useThemeColors();
  const { toggle, isPending } = useContactToggle(alumnId, isContact);
  const Icon = isContact ? UserMinus : UserPlus;

  return (
    <Button
      size="lg"
      variant="outline"
      className="w-full"
      disabled={isPending}
      onPress={() => void toggle()}
    >
      <Icon size={18} color={isContact ? theme.destructive : theme.foreground} />
      <Text>{isContact ? "Usuń z kontaktów" : "Dodaj do kontaktów"}</Text>
    </Button>
  );
}
