import { Toaster as Sonner, ToasterProps } from "sonner";
import { useTheme } from "../../context/ThemeContext";

const Toaster = ({ ...props }: ToasterProps) => {
  const { isDark } = useTheme();

  return (
    <Sonner
      theme={isDark ? "dark" : "light"}
      position="bottom-right"
      richColors
      closeButton
      expand={true}
      visibleToasts={5}
      offset={24}
      gap={8}
      {...props}
    />
  );
};

export { Toaster };
