import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { ScheduleData } from '../types/schedule';
import { WidgetCard, type WidgetPreset } from './WidgetCard';

interface EmbedWidgetViewProps {
  schedule: ScheduleData | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  preset?: WidgetPreset;
  onExitEmbed?: () => void;
}

export const EmbedWidgetView = React.memo<EmbedWidgetViewProps>(
  ({ schedule, onRefresh, isRefreshing, preset = 'timeline', onExitEmbed }) => {
    return (
      <div className="min-h-screen bg-canvas p-4 flex flex-col items-center justify-center gap-3">
        <div className="w-full max-w-md space-y-3 venergo-page-enter">
          <WidgetCard
            preset={preset}
            schedule={schedule}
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
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-sm rounded-lg bg-canvas-control text-ink-secondary hover:bg-surface-hover hover:text-ink transition-[color,background-color,scale] duration-150 active:scale-[0.96] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Открыть приложение</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }
);
