import React from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';

export const TicketTrendsChart = ({ data }) => {
  return (
    <ResponsiveContainer width="100%" height={250}>
      <AreaChart
        data={data}
        margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
      >
        <defs>
          {/* Gradiente para Tickets Creados */}
          <linearGradient id="colorCreados" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
          </linearGradient>
          {/* Gradiente para Tickets Resueltos */}
          <linearGradient id="colorResueltos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
          </linearGradient>
        </defs>
        
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" opacity={0.2} />
        
        <XAxis 
          dataKey="name" 
          tick={{ fill: '#6b7280', fontSize: 12 }} 
          tickLine={false}
          axisLine={false}
          dy={10}
        />
        <YAxis 
          tick={{ fill: '#6b7280', fontSize: 12 }} 
          tickLine={false}
          axisLine={false}
          dx={-10}
        />
        
        <Tooltip 
          contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px', color: '#fff' }}
          itemStyle={{ color: '#e5e7eb' }}
        />
        <Legend verticalAlign="top" height={36} iconType="circle" />
        
        <Area 
          type="monotone" 
          dataKey="creados" 
          name="Nuevos Tickets" 
          stroke="#3b82f6" 
          strokeWidth={2}
          fillOpacity={1} 
          fill="url(#colorCreados)" 
        />
        <Area 
          type="monotone" 
          dataKey="resueltos" 
          name="Tickets Resueltos" 
          stroke="#10b981" 
          strokeWidth={2}
          fillOpacity={1} 
          fill="url(#colorResueltos)" 
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};