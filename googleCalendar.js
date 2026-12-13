// Google Calendar API v3 Bidirectional Sync (Read & Write)
const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

const DURATION_MINUTES = {
  '30m': 30,
  '60m': 60,
  '90m': 90,
  '2h': 120,
};

function getTodayBoundsISO() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return {
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
  };
}

function buildSlotRangeISO(slotHHMM, durationLabel = '60m') {
  const [hh, mm] = slotHHMM.split(':').map(Number);
  const start = new Date();
  start.setHours(hh, mm || 0, 0, 0);
  const mins = DURATION_MINUTES[durationLabel] || 60;
  const end = new Date(start.getTime() + mins * 60 * 1000);
  return {
    startISO: start.toISOString(),
    endISO: end.toISOString(),
  };
}

/**
 * READ: Fetch today's events from the user's primary Google Calendar
 */
export async function fetchTodayGoogleCalendarEvents(accessToken) {
  if (!accessToken) throw new Error('Missing Google Calendar access token.');
  const { timeMin, timeMax } = getTodayBoundsISO();
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
  });

  const res = await fetch(`${CALENDAR_BASE}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar read error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return (data.items || []).map((item) => {
    const startRaw = item.start?.dateTime || item.start?.date || '';
    const endRaw = item.end?.dateTime || item.end?.date || '';
    const startDate = startRaw ? new Date(startRaw) : null;
    const hourStr =
      startDate && item.start?.dateTime
        ? startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
        : 'All Day';

    return {
      id: item.id,
      summary: item.summary || '(Untitled Event)',
      startRaw,
      endRaw,
      hourStr,
      htmlLink: item.htmlLink || '',
      isFlowStateBlock: Boolean(item.extendedProperties?.private?.flowstateTaskId),
      flowstateTaskId: item.extendedProperties?.private?.flowstateTaskId || null,
    };
  });
}

/**
 * WRITE (Create or Update): Push a scheduled FlowState task directly to Google Calendar
 */
export async function upsertGoogleCalendarTaskEvent(accessToken, task) {
  if (!accessToken) throw new Error('Missing Google Calendar access token.');
  const { startISO, endISO } = buildSlotRangeISO(task.timeSlot || '09:00', task.duration || '60m');
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const body = {
    summary: `[FlowState] ${task.title}`,
    description: `Scheduled from FlowState OS • Energy Profile: ${task.energy === 'high' ? 'High Focus' : 'Light Task'} • Duration: ${task.duration}`,
    start: { dateTime: startISO, timeZone },
    end: { dateTime: endISO, timeZone },
    colorId: task.energy === 'high' ? '9' : '2', // Blueberry vs Sage
    extendedProperties: {
      private: {
        flowstateTaskId: String(task.id),
      },
    },
  };

  const isUpdate = Boolean(task.gcalEventId);
  const url = isUpdate ? `${CALENDAR_BASE}/${encodeURIComponent(task.gcalEventId)}` : CALENDAR_BASE;
  const method = isUpdate ? 'PATCH' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (res.status === 401) {
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar write error (${res.status}): ${errText}`);
  }

  return await res.json();
}

/**
 * WRITE (Delete): Remove an event from Google Calendar when unscheduled/deleted
 */
export async function deleteGoogleCalendarEvent(accessToken, eventId) {
  if (!accessToken || !eventId) return;
  await fetch(`${CALENDAR_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}
