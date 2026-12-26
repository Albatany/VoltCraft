import { materialCss } from '@/lib/render/palette';
import { defsMarkup } from '@/lib/render/svg';

/** Colours and patterns the engine's drawings refer to, once per page. */
export const Palette = () => (
  <>
    <style dangerouslySetInnerHTML={{ __html: materialCss() }} />
    <svg className="defs" width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}><defs dangerouslySetInnerHTML={{ __html: defsMarkup('light') }} /></svg>
  </>
);
