export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-md bg-warning-container px-4 py-3 font-body text-body-md text-on-warning-container"
    >
      {children}
    </p>
  );
}
