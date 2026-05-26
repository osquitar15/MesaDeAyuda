export const Input = ({ label, error, className = '', ...props }) => {
  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label className="text-sm font-medium text-foreground">
          {label}
        </label>
      )}
      <input 
        className={`px-4 py-2.5 rounded-md border bg-background text-foreground placeholder:text-muted focus:outline-none focus:ring-2 transition-enterprise
        ${error 
          ? 'border-danger focus:border-danger focus:ring-danger/20' 
          : 'border-border focus:border-primary focus:ring-primary/20 hover:border-primary/50'
        } ${className}`}
        {...props}
      />
      {error && (
        <span className="text-xs font-medium text-danger mt-1">
          {error}
        </span>
      )}
    </div>
  );
};