import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { LucideAngularModule } from 'lucide-angular';

interface InfoCard {
  title: string;
  description: string;
  icon: string;
  items?: string[];
}

interface FAQItem {
  question: string;
  answer: string;
}

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [CommonModule, RouterLink, MatButtonModule, MatExpansionModule, LucideAngularModule],
  template: `
    <div class="about-page">
      <section class="about-hero glass-panel">
        <div>
          <span class="eyebrow">About Monogram Store</span>
          <h1>Engineering Flawless Stitch Files for Premium Designers & Boutiques</h1>
          <p>
            We supply production-ready digital stitch files for personalized fashion, traditional ceremonial wear, luxury gifts, and boutique branding.
            Our focus is clean stitch mapping, reliable grouping, and practical formats that work in real production.
          </p>
          <div class="hero-actions">
            <a mat-flat-button color="primary" routerLink="/shop">Browse Catalog</a>
            <a mat-stroked-button routerLink="/">View Visual Home</a>
          </div>
        </div>
        <div class="about-hero-image">
          <img src="/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png" alt="Agbada embroidery design">
        </div>
      </section>

      <section class="info-section" id="info-section">
        <div class="section-heading">
          <span class="eyebrow">Applications</span>
          <h2>What customers can stitch these designs on</h2>
        </div>
        <div class="info-grid">
          <article class="info-card glass-panel" *ngFor="let item of applications">
            <lucide-icon [name]="item.icon" class="info-icon"></lucide-icon>
            <h3>{{ item.title }}</h3>
            <p>{{ item.description }}</p>
            <ul *ngIf="item.items">
              <li *ngFor="let point of item.items">{{ point }}</li>
            </ul>
          </article>
        </div>
      </section>

      <section class="split-section glass-panel">
        <div>
          <span class="eyebrow">African fashion niche</span>
          <h2>Made with traditional garment realities in mind</h2>
          <p>
            Traditional West African garments often use stiff, heavy, or textured fabrics. Aso Oke strips,
            Senator wool blends, brocade, cashmere, and starched Agbada cotton need careful density and
            stabilization choices so the embroidery does not pucker, sink, slip, or distort.
          </p>
          <p>
            Our catalog is organized so customers can quickly find files for chest pieces, pockets, cuffs,
            sleeves, caps, towels, gifts, and branded apparel.
          </p>
        </div>
        <div class="image-stack">
          <img src="/assets/images/heritage/aso_oke_alaari_monogram_1780995889110.png" alt="Aso Oke embroidery">
          <img src="/assets/images/heritage/senator_tonal_monogram_green_1780995861493.png" alt="Senator tonal embroidery">
        </div>
      </section>

      <section class="info-section" id="order-workflow">
        <div class="section-heading">
          <span class="eyebrow">Order workflow</span>
          <h2>How purchase and download works</h2>
        </div>
        <div class="steps-grid">
          <article class="step-card glass-panel" *ngFor="let step of steps; let i = index">
            <span class="step-number">{{ i + 1 }}</span>
            <h3>{{ step.title }}</h3>
            <p>{{ step.description }}</p>
          </article>
        </div>
      </section>

      <section class="info-section" id="quality-commitments">
        <div class="section-heading">
          <span class="eyebrow">Quality commitments</span>
          <h2>Why designers choose these files</h2>
        </div>
        <div class="info-grid four">
          <article class="info-card glass-panel" *ngFor="let reason of reasons">
            <lucide-icon [name]="reason.icon" class="info-icon"></lucide-icon>
            <h3>{{ reason.title }}</h3>
            <p>{{ reason.description }}</p>
          </article>
        </div>
      </section>

      <section class="faq-section glass-panel">
        <div class="section-heading">
          <span class="eyebrow">Help desk</span>
          <h2>Frequently asked questions</h2>
        </div>
        <mat-accordion>
          <mat-expansion-panel *ngFor="let faq of faqs; let first = first" [expanded]="first">
            <mat-expansion-panel-header>
              <mat-panel-title>{{ faq.question }}</mat-panel-title>
            </mat-expansion-panel-header>
            <p>{{ faq.answer }}</p>
          </mat-expansion-panel>
        </mat-accordion>
      </section>
    </div>
  `,
  styleUrl: './about.component.scss'
})
export class AboutComponent {
  applications: InfoCard[] = [
    {
      title: 'Fashion & Traditional Wear',
      description: 'Suitable for Nigerian and West African ceremonial attire, Senator suits, shirts, caps, and custom garments.',
      icon: 'shirt',
      items: ['Agbada centerpieces', 'Kaftan chest plates', 'Pocket and cuff designs', 'Fila and cap accents']
    },
    {
      title: 'Luxury Personalized Gifts',
      description: 'Useful for customers creating tailored family gifts, wedding souvenirs, premium linens, and branded keepsakes.',
      icon: 'gift',
      items: ['Towels', 'Robes', 'Handkerchiefs', 'Blankets', 'Napkins']
    },
    {
      title: 'Corporate Branding',
      description: 'Designed for professional identity pieces and production embroidery on uniforms and promotional goods.',
      icon: 'briefcase',
      items: ['Uniforms', 'Lab coats', 'Blazer crests', 'Executive bags', 'Polo caps']
    }
  ];

  steps = [
    { title: 'Select a design', description: 'Browse by category, placement, style, or garment use-case.' },
    { title: 'Sign in', description: 'Create an account so purchases and downloads stay attached to the customer.' },
    { title: 'Order on WhatsApp', description: 'The product page opens a prepared WhatsApp message for direct order support.' },
    { title: 'Pay and verify', description: 'Payment is handled off-site, then admin verifies and unlocks the order.' },
    { title: 'Download files', description: 'Approved customers download the clean ZIP file from their dashboard.' }
  ];

  reasons: InfoCard[] = [
    { title: 'Manual digitizing focus', description: 'Files are prepared for clean stitch flow, balanced density, and practical production use.', icon: 'feather' },
    { title: 'Grouped downloads', description: 'Multiple placement or format files can be bundled into one product download.', icon: 'folder-archive' },
    { title: 'Major formats supported', description: 'Catalog items can include DST, PES, EXP, JEF, HUS, VP3, XXX, EMB, EMX, and ZIP bundles.', icon: 'download-cloud' },
    { title: 'Traditional fabric awareness', description: 'The catalog emphasizes Aso Oke, Agbada, Senator wear, and other heavy fabric contexts.', icon: 'crown' }
  ];

  faqs: FAQItem[] = [
    {
      question: 'How do I buy a design?',
      answer: 'Open a design, sign in, and use the WhatsApp order button. Admin verifies payment before the download is unlocked.'
    },
    {
      question: 'Can I re-download purchased files?',
      answer: 'Yes. Approved purchases stay linked to the customer account under My Purchases.'
    },
    {
      question: 'What formats are supported?',
      answer: 'Products may include common embroidery formats such as DST, PES, EXP, JEF, HUS, VP3, XXX, EMB, EMX, or grouped ZIP files.'
    },
    {
      question: 'Can these designs work on traditional fabrics?',
      answer: 'Yes, the catalog is built around heavy and textured garment contexts like Aso Oke, Senator fabric, brocade, cashmere, and Agbada cotton.'
    }
  ];
}
