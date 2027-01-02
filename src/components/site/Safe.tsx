'use client';
import { catchError } from 'next/error';
import { useEffect } from 'react';
import { UI } from '@/lib/i18n/ui';
import { toast } from '@/lib/workbench/state';

/** Around a part that loads later and that the page can do without. When it does not arrive, the page says so and goes on. */
export const Safe = catchError(function Missing() {
  useEffect(() => toast(UI.partFailed, { bad: true }), []);
  return null;
});
