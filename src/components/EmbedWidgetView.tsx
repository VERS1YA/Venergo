import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { ScheduleData } from '../types/schedule';
import type { KyivNow } from '../utils/scheduleEngine';
import { WidgetCard, type WidgetPreset } from './WidgetCard';

interface EmbedWidgetViewProps {
  schedule: ScheduleData | null;
  kyivNow: KyivNow;
  onRefresh: () => void;
  isRefreshing: boolean;
  preset?: WidgetPreset;
  onExitEmbed?: () => void;
}

export const EmbedWidgetView: React.FC<EmbedWidgetViewProps> = ({
  schedule,
  kyivNow,
  onRefresh,
  isRefreshing,
  preset = 'timeline',
  onExitEmbed,
}) => {
  return (
    <div className="min-h-screen p-4 bg-canvas flex flex-col items-center justify-center gap-3">
      <div className="w-full max-w-md space-y-3">
        <WidgetCard
          preset={preset}
          schedule={schedule}
          kyivNow={kyivNow}
          onRefresh={onRefresh}
          isRefreshing={isRefreshing}
          onOpenApp={onExitEmbed}
          embeddedSurface
        />

        {onExitEmbed && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onExitEmbed}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 text-sm leading-none rounded-lg bg-canvas-control text-ink-secondary hover:bg-surface-hover hover:text-ink transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Открыть приложение</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
