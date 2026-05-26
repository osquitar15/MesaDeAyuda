import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export function StatCard({ title, value, icon: Icon, trend, trendValue, isLoading }) {
  const isPositive = trend === 'up';

  return (
    <div className="bg-surface border border-border rounded-xl p-6 shadow-sm hover:shadow-md transition-all duration-300 group">
      
      {/* Cabecera de la Tarjeta */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-muted tracking-tight">{title}</h3>
        <div className="p-2 bg-primary/5 rounded-md text-primary group-hover:bg-primary/10 transition-colors duration-300">
          <Icon className="w-5 h-5" />
        </div>
      </div>
      
      {/* Valor Principal con Skeleton Loader */}
      <div className="flex items-baseline space-x-2 min-h-[36px]">
        {isLoading ? (
          <div className="h-9 w-24 bg-border/60 animate-pulse rounded-md"></div>
        ) : (
          <span className="text-3xl font-bold text-foreground animate-in fade-in duration-500">
            {value !== undefined && value !== null ? value : "--"}
          </span>
        )}
      </div>
      
      {/* Indicador de Tendencia (SLA) con Skeleton Loader */}
      <div className="mt-4 flex items-center text-sm min-h-[20px]">
        {isLoading ? (
          <div className="h-4 w-32 bg-border/40 animate-pulse rounded-md"></div>
        ) : trendValue ? (
          <div className="animate-in fade-in duration-500 flex items-center">
            {isPositive ? (
              <ArrowUpRight className="w-4 h-4 text-sla-success mr-1" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-sla-danger mr-1" />
            )}
            <span className={`font-medium ${isPositive ? 'text-sla-success' : 'text-sla-danger'}`}>
              {trendValue}
            </span>
            <span className="text-muted ml-2">vs mes anterior</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}