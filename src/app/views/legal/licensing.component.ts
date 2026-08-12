import { Component } from '@angular/core';

@Component({
  selector: 'app-licensing',
  standalone: true,
  template: `
    <div class="legal-page glass-panel">
      <h1>Licensing & Usage Terms</h1>
      <p class="last-updated">Last updated: {{ currentYear }}</p>
      <section>
        <h2>1. Standard Commercial License</h2>
        <p>When you purchase a digital embroidery file from us, you are granted a non-exclusive, non-transferable license to use the design.</p>
      </section>
      <section>
        <h2>2. Permitted Uses</h2>
        <ul>
          <li>You may stitch the design onto physical items for personal use.</li>
          <li>You may stitch the design onto physical items (such as clothing, bags, or gifts) to sell commercially in your boutique or online store (up to 500 physical units per design).</li>
        </ul>
      </section>
      <section>
        <h2>3. Prohibited Uses</h2>
        <ul>
          <li>You may NOT resell, share, trade, or distribute the digital file in any format.</li>
          <li>You may NOT alter the digital file and claim it as your own work.</li>
          <li>You may NOT use the design for mass production (over 500 units) without a separate Extended License.</li>
        </ul>
      </section>
    </div>
  `,
  styles: [`
    .legal-page { max-width: 800px; margin: 40px auto; padding: 40px; color: var(--text-color); border-radius: 16px; }
    h1 { font-size: 2.5rem; margin-bottom: 10px; color: var(--gold-metallic-primary, #d4af37); font-weight: 800; }
    .last-updated { color: var(--text-muted); font-size: 0.9rem; margin-bottom: 30px; }
    h2 { font-size: 1.4rem; margin-top: 30px; margin-bottom: 12px; font-weight: 600; }
    p, li { line-height: 1.7; margin-bottom: 15px; color: var(--text-muted); }
    ul { padding-left: 20px; margin-bottom: 15px; color: var(--text-muted); }
    @media (max-width: 768px) { .legal-page { margin: 20px; padding: 24px; } h1 { font-size: 2rem; } }
  `]
})
export class LicensingComponent {
  currentYear = new Date().getFullYear();
}
