type ButtonVariant = "primary" | "secondary" | "text";
type ButtonState = "default" | "hover" | "outline" | "disabled";

const base =
  "inline-flex items-center justify-center rounded-md px-6 py-2 text-body-md transition-colors";

const styles: Record<ButtonVariant, Record<ButtonState, string>> = {
  primary: {
    default: "bg-text-primary text-bg-primary",
    hover: "bg-text-primary/90 text-bg-primary",
    outline: "bg-transparent text-text-primary border border-text-primary",
    disabled: "bg-text-primary text-bg-primary opacity-40 cursor-not-allowed",
  },
  secondary: {
    default: "bg-bg-secondary text-text-primary border border-border",
    hover: "bg-border text-text-primary border border-border",
    outline: "bg-transparent text-text-secondary border border-text-secondary",
    disabled:
      "bg-bg-secondary text-text-primary border border-border opacity-40 cursor-not-allowed",
  },
  text: {
    default: "bg-transparent text-text-primary",
    hover: "bg-transparent text-bias-right",
    outline: "bg-transparent text-text-primary border border-border",
    disabled: "bg-transparent text-text-secondary opacity-40 cursor-not-allowed",
  },
};

export function Button({
  variant,
  state,
  children,
}: {
  variant: ButtonVariant;
  state: ButtonState;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={state === "disabled"}
      className={`${base} ${styles[variant][state]}`}
    >
      {children}
    </button>
  );
}
