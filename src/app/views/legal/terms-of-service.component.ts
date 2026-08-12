import { Component } from '@angular/core';

@Component({
  selector: 'app-terms-of-service',
  standalone: true,
  template: `
    <div class="legal-page glass-panel">
      <h1>Terms of Service</h1>
      <p class="last-updated">Last updated: {{ currentYear }}</p>
      <section>
        <h2>1. Acceptance of Terms</h2>
        <p>By accessing or using our website and purchasing our digital embroidery files, you agree to be bound by these Terms of Service.</p>
      </section>
      <section>
        <h2>2. Use of Service</h2>
        <p>You must be at least 18 years old to use this Service. You are responsible for maintaining the confidentiality of your account password.</p>
      </section>
      <section>
        <h2>3. Digital Products</h2>
        <p>All products sold are digital embroidery files. No physical products will be shipped. You are responsible for ensuring your embroidery machine supports the file formats provided before purchase.</p>
      </section>
      <section>
        <h2>4. Intellectual Property</h2>
        <p>All designs, text, graphics, and logos on this site are the property of Monogram Store and are protected by copyright laws.</p>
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
export class TermsOfServiceComponent {
  currentYear = new Date().getFullYear();
}
