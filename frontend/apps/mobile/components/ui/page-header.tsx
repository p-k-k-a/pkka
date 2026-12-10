import { Text } from "@/components/ui/text";
import { HEADER_RADIUS, type HeaderScroll } from "@/lib/header-scroll";
import { cn } from "@/lib/utils";
import * as React from "react";
import { View } from "react-native";

type EyebrowProps = {
  children: string;
  onCard?: boolean;
  className?: string;
};

function Eyebrow({ children, onCard = false, className }: EyebrowProps) {
  return (
    <View
      className={cn(
        "self-start rounded-lg px-3 py-1",
        onCard ? "bg-accent/10 dark:bg-background" : "bg-background",
        className,
      )}
    >
      <Text className="text-accent text-xs font-semibold uppercase tracking-widest">
        {children}
      </Text>
    </View>
  );
}

type PageHeaderProps = {
  eyebrow?: string;
  /** Only for a title other than the one in ScreenHeader. */
  title?: string;
  description?: string;
  scroll?: HeaderScroll;
  className?: string;
  children?: React.ReactNode;
};

function PageHeader({ eyebrow, title, description, scroll, className, children }: PageHeaderProps) {
  return (
    <View
      className={cn("bg-muted gap-2 px-5 pb-6", className)}
      style={{
        paddingTop: HEADER_RADIUS + 8,
        borderBottomLeftRadius: HEADER_RADIUS,
        borderBottomRightRadius: HEADER_RADIUS,
      }}
      onLayout={scroll?.onHeaderLayout}
    >
      <View className="bg-muted absolute inset-x-0 bottom-full h-96" />
      {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
      {title ? (
        <Text
          role="heading"
          aria-level="2"
          className="font-heading text-foreground text-[28px] font-semibold leading-tight tracking-tight"
        >
          {title}
        </Text>
      ) : null}
      {description ? (
        <Text className="text-muted-foreground text-base leading-relaxed">{description}</Text>
      ) : null}
      {children}
    </View>
  );
}

export { Eyebrow, PageHeader };
