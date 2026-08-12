import { Component } from '@angular/core';

@Component({
  selector: 'app-privacy-policy',
  standalone: true,
  template: `
    <div class="legal-page glass-panel">
      <h1>Privacy Policy</h1>
      <p class="last-updated">Last updated: {{ currentYear }}</p>
      <section>
        <h2>1. Information We Collect</h2>
        <p>We collect information you provide directly to us when you create an account, make a purchase, or sign up for our newsletter. This includes your name, email address, and payment information processed securely via our payment partners.</p>
      </section>
      <section>
        <h2>2. How We Use Your Information</h2>
        <p>We use the information we collect to provide, maintain, and improve our services, to process transactions, and to send you related information, including purchase confirmations and invoices.</p>
      </section>
      <section>
        <h2>3. Data Security</h2>
        <p>We implement appropriate technical and organizational security measures designed to protect the security of any personal information we process. However, please also remember that we cannot guarantee that the internet itself is 100% secure.</p>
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
export class PrivacyPolicyComponent {
  currentYear = new Date().getFullYear();
}
