import { ChangeDetectionStrategy, Component, input } from '@angular/core';

let nextBrandMarkId = 0;

@Component({
  selector: 'app-brand-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      line-height: 0;
    }

    svg {
      display: block;
    }
  `,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          [attr.id]="bgId"
          x1="4"
          y1="2"
          x2="60"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#0F2557" />
          <stop offset="52%" stop-color="#1E3A8A" />
          <stop offset="100%" stop-color="#2563EB" />
        </linearGradient>
        <linearGradient
          [attr.id]="glossId"
          x1="8"
          y1="4"
          x2="40"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
        </linearGradient>
        <linearGradient
          [attr.id]="dotId"
          x1="42"
          y1="28"
          x2="49"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stop-color="#7DD3FC" />
          <stop offset="100%" stop-color="#38BDF8" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="16" [attr.fill]="'url(#' + bgId + ')'" />
      <path
        d="M18 3 H46 C54.5 3 61 9.5 61 18 V24 C46 31 20 34 3 28 V18 C3 9.5 9.5 3 18 3 Z"
        [attr.fill]="'url(#' + glossId + ')'"
      />
      <rect
        x="2.75"
        y="2.75"
        width="58.5"
        height="58.5"
        rx="15.25"
        stroke="#FFFFFF"
        stroke-opacity="0.2"
        stroke-width="1.5"
      />

      <path
        d="M41.5 20.5 A14.5 14.5 0 1 0 41.5 43.5"
        stroke="#FFFFFF"
        stroke-width="6.4"
        stroke-linecap="round"
      />
      <path d="M18.5 32 H36.5" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" />
      <circle cx="45.5" cy="32" r="4.2" [attr.fill]="'url(#' + dotId + ')'" />
    </svg>
  `,
})
export class BrandMarkComponent {
  readonly size = input<number>(36);

  private readonly uid = ++nextBrandMarkId;
  protected readonly bgId = `evro-bm-bg-${this.uid}`;
  protected readonly glossId = `evro-bm-gloss-${this.uid}`;
  protected readonly dotId = `evro-bm-dot-${this.uid}`;
}
