async function loadWidgetPayload(tag, force) {
  const dataUrl = force ? '/api/widget-data?force=1' : '/api/widget-data';
  const templateUrl =
    tag === 'venergo-schedule'
      ? '/widgets/timeline-template.json'
      : '/widgets/status-template.json';

  const [templateRes, dataRes] = await Promise.all([
    fetch(templateUrl, { cache: 'no-cache' }),
    fetch(dataUrl, { cache: 'no-store' }),
  ]);

  if (!templateRes.ok || !dataRes.ok) {
    return null;
  }

  const [template, data] = await Promise.all([
    templateRes.text(),
    dataRes.text(),
  ]);

  return { template, data };
}

async function updateWidgetByTag(tag, force) {
  if (!self.widgets || typeof self.widgets.updateByTag !== 'function') return;
  try {
    const payload = await loadWidgetPayload(tag, force);
    if (!payload) return;
    await self.widgets.updateByTag(tag, payload);
  } catch (err) {
    console.error('Widget update failed:', err);
  }
}

async function updateAllWidgets(force) {
  if (!self.widgets || typeof self.widgets.getByTag !== 'function') return;
  await Promise.all([
    updateWidgetByTag('venergo-status', force),
    updateWidgetByTag('venergo-schedule', force),
  ]);
}

self.addEventListener('widgetinstall', (event) => {
  const tag = event.widget && event.widget.definition && event.widget.definition.tag;
  if (!tag) return;
  event.waitUntil(updateWidgetByTag(tag, false));
});

self.addEventListener('widgetresume', (event) => {
  const tag = event.widget && event.widget.definition && event.widget.definition.tag;
  if (!tag) return;
  event.waitUntil(updateWidgetByTag(tag, false));
});

self.addEventListener('widgetclick', (event) => {
  const action = event.action;
  const tag = event.widget && event.widget.definition && event.widget.definition.tag;

  if (action === 'refresh' && tag) {
    event.waitUntil(updateWidgetByTag(tag, true));
    return;
  }

  const targetUrl =
    action === 'open_schedule' ? '/?page=schedule' : '/?page=overview';
  event.waitUntil(
    self.clients.openWindow(targetUrl)
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'venergo-widget-sync') {
    event.waitUntil(updateAllWidgets(true));
  }
});
