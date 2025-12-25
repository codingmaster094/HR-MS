export const formatTime = (date: Date | string | null): string => {
  if (!date) return '—';
  return new Date(date).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

export const formatTime12h = (date: Date | string | null): string => {
  if (!date) return '—';
  return new Date(date).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const formatDate = (date: Date | string): string => {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateShort = (date: Date | string): string => {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

export const formatDuration = (minutes: number | null): string => {
  if (minutes === null) return '—';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const mins = Math.abs(minutes) % 60;
  const sign = minutes < 0 ? '-' : '';
  if (hours === 0) return `${sign}${mins}m`;
  return `${sign}${hours}h ${mins}m`;
};

export const formatDateTime = (date: Date | string): string => {
  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

export const isSameDay = (date1: Date | string, date2: Date | string): boolean => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return d1.toDateString() === d2.toDateString();
};

export const toInputDateTime = (date: Date | string): string => {
  const d = new Date(date);
  const offset = d.getTimezoneOffset();
  const adjusted = new Date(d.getTime() - offset * 60000);
  return adjusted.toISOString().slice(0, 16);
};

export const fromInputDateTime = (value: string): string => {
  return new Date(value).toISOString();
};

// Office timing constants (in minutes from midnight)
export const OFFICE_START = 9 * 60 + 15; // 9:15 AM = 555 minutes
export const OFFICE_END = 18 * 60 + 30; // 6:30 PM = 1110 minutes
export const LUNCH_START = 13 * 60; // 1:00 PM = 780 minutes
export const LUNCH_END = 13 * 60 + 45; // 1:45 PM = 825 minutes
export const LUNCH_DURATION = 45; // 45 minutes
export const EXPECTED_WORK_DURATION = 8 * 60 + 30; // 8h 30m = 510 minutes

export const getMinutesFromMidnight = (date: Date): number => {
  return date.getHours() * 60 + date.getMinutes();
};

export const calculateLunchOverlap = (clockInTime: Date, clockOutTime: Date): number => {
  const inMinutes = getMinutesFromMidnight(clockInTime);
  const outMinutes = getMinutesFromMidnight(clockOutTime);
  
  // Check if attendance overlaps with lunch period
  const overlapStart = Math.max(inMinutes, LUNCH_START);
  const overlapEnd = Math.min(outMinutes, LUNCH_END);
  
  if (overlapEnd > overlapStart) {
    return overlapEnd - overlapStart;
  }
  return 0;
};

export const isWeekend = (date: Date): boolean => {
  const day = date.getDay();
  return day === 0 || day === 6; // Sunday = 0, Saturday = 6
};

export const isWorkingDay = (date: Date): boolean => {
  return !isWeekend(date);
};
