type UserAvatarProps = {
  avatar?: string;
  initials?: string;
  name?: string;
  className?: string;
  size?: "sm" | "md";
  variant?: "header" | "sidebar";
};

export function UserAvatar({
  avatar,
  initials,
  name,
  className = "",
  size = "sm",
  variant = "header",
}: UserAvatarProps) {
  const sizeClass =
    size === "sm" ? "w-6 h-6 text-[9px] rounded-md" : "w-7 h-7 text-[10px] rounded-md";
  const fallbackClass =
    variant === "sidebar"
      ? "bg-white/20 text-white"
      : "bg-primary text-primary-foreground";

  if (avatar) {
    return (
      <img
        src={avatar}
        alt={name || "Profile"}
        className={`object-cover flex-shrink-0 ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`premium-avatar flex items-center justify-center font-bold flex-shrink-0 ${sizeClass} ${fallbackClass} ${className}`}
    >
      {initials}
    </div>
  );
}
