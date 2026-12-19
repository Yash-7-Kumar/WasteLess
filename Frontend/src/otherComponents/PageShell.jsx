export default function PageShell({ children }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] w-full flex items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
      {children}
    </div>
  );
}
