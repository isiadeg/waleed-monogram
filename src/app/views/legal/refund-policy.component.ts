import { Component } from '@angular/core';

@Component({
  selector: 'app-refund-policy',
  standalone: true,
  template: `
    <div class="legal-page glass-panel">
      <h1>Refund Policy</h1>
      <p class="last-updated">Last updated: {{ currentYear }}</p>
      <section>
        <h2>1. Digital Products Only</h2>
        <p>Because all products sold on our platform are digital files (e.g., .DST, .PES, .EXP), they cannot be returned once downloaded.</p>
      </section>
      <section>
        <h2>2. No Refunds</h2>
        <p>We do not offer refunds, exchanges, or cancellations once a digital file has been purchased and the download link has been generated. Please review all product details and format compatibility carefully before making a purchase.</p>
      </section>
      <section>
        <h2>3. Defective Files</h2>
        <p>If you encounter a technical issue with a file (e.g., it is corrupted or will not open in your software despite matching the listed format), please contact our support team within 7 days of purchase. We will replace the defective file or provide a working version.</p>
      </section>
    </div>
  `,
  styles: [`
    .legal-page { max-width: 800px; margin: 40px auto; padding: 40px; color: var(--text-color); border-radius: 16px; }
    h1 { font-size: 2.5rem; margin-bottom: 10px; color: var(--gold-metallic-primary, #d4af37); font-weight: 800; }
    .last-updated { color: var(--text-muted); font-size: 0.9rem; margin-bottom: 30px; }
    h2 { font-size: 1.4rem; margin-top: 30px; margin-bottom: 12px; font-weight: 600; }
    p { line-height: 1.7; margin-bottom: 15px; color: var(--text-muted); }
    @media (max-width: 768px) { .legal-page { margin: 20px; padding: 24px; } h1 { font-size: 2rem; } }
  `]
})
export class RefundPolicyComponent {
  currentYear = new Date().getFullYear();
}
