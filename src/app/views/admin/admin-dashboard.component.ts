import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { PurchaseBaseService } from '../../services/purchase.base.service';
import { WatermarkService } from '../../services/watermark.service';
import { Monogram, Purchase, HomepageSettings } from '../../models/types';
import { PricePipe } from '../../pipes/price.pipe';
import { environment } from '../../../environments/environment';
import { Subscription } from 'rxjs';
import JSZip from 'jszip';
import { readSheet } from 'read-excel-file/browser';
import {
  LucideAngularModule,
  Plus,
  Trash2,
  Download,
  CheckCircle,
  Clock,
  Sparkles,
  FileText,
  Shield,
  Edit2,
  X
} from 'lucide-angular';

interface BulkImportRow {
  code: string;
  name: string;
  category: string;
  price: number;
  description: string;
  dimensions?: string;
  stitchCount?: number;
  stitchDensity?: string;
  optimalFabric: string[];
  tags: string[];
  availableFormats: string[];
  colorCount?: number;
  hoopSize?: string;
  previewImageName: string;
  previewImageFile?: File;
  designFiles: File[];
  existingMonogramId?: string;
  status: 'ready' | 'duplicate' | 'error' | 'uploaded';
  message: string;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatTabsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCheckboxModule,
    MatChipsModule,
    MatIconModule,
    LucideAngularModule,
    PricePipe
  ],
  template: `
    <div class="admin-container">
      <header class="admin-header-panel">
        <div class="admin-title-row">
          <lucide-icon name="shield" class="admin-icon gradient-text"></lucide-icon>
          <h1 class="admin-title gradient-text">Administrator Console</h1>
        </div>
        <p class="admin-subtitle text-muted">
          {{ editingMonogramId() ? 'Modify design details, specs, and categorization for existing inventory.' : 'Upload designs with auto-canvas watermarking, adjust catalog inventory, and verify customer payments.' }}
        </p>
      </header>

      <mat-tab-group 
        class="admin-tab-group glass-panel" 
        [selectedIndex]="activeTabIndex()"
        (selectedIndexChange)="activeTabIndex.set($event)"
        dynamicHeight 
        animationDuration="300ms">
        <!-- TAB 1: UPLOAD DESIGN -->
        <mat-tab [label]="editingMonogramId() ? 'Edit Monogram' : 'Upload Monogram'">
          <div class="tab-content upload-tab">
            <h2 class="section-title">{{ editingMonogramId() ? 'Edit Existing Design' : 'Register New Embroidery Design' }}</h2>
            
            <form #uploadForm="ngForm" (ngSubmit)="onUploadSubmit(uploadForm)" class="upload-form">
              <div *ngIf="uploadError()" class="error-banner">{{ uploadError() }}</div>
              <div *ngIf="uploadSuccess()" class="success-banner">{{ uploadSuccess() }}</div>

              <div class="form-grid">
                <!-- Left: Text Metadata -->
                <div class="form-column">
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Monogram Design Name</mat-label>
                    <input 
                      matInput 
                      name="name" 
                      ngModel 
                      required 
                      #nameInput="ngModel"
                      placeholder="e.g. Baroque Gold Crest">
                    <mat-error *ngIf="nameInput.invalid && nameInput.touched">Name is required</mat-error>
                  </mat-form-field>

                  <div class="row-fields">
                    <mat-form-field appearance="outline" class="half-width">
                      <mat-label>Category</mat-label>
                      <mat-select name="category" ngModel="Alphabets" required>
                        <mat-option *ngFor="let cat of categories" [value]="cat">{{ cat }}</mat-option>
                      </mat-select>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="half-width">
                      <mat-label>Price ({{ currencyCode }})</mat-label>
                      <input 
                        matInput 
                        type="number" 
                        name="price" 
                        ngModel 
                        required 
                        min="1" 
                        step="0.01"
                        #priceInput="ngModel"
                        placeholder="15.00">
                      <span matPrefix>{{ currencySymbol }}&nbsp;</span>
                      <mat-error *ngIf="priceInput.invalid && priceInput.touched">Valid price is required</mat-error>
                    </mat-form-field>
                  </div>

                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Design Description & Spec Details</mat-label>
                    <textarea 
                      matInput 
                      name="description" 
                      ngModel 
                      required 
                      #descInput="ngModel"
                      rows="3"
                      placeholder="Specify sizes, recommended stitch density, and usage instructions..."></textarea>
                    <mat-error *ngIf="descInput.invalid && descInput.touched">Description is required</mat-error>
                  </mat-form-field>

                  <!-- Professional Specs Section -->
                  <div class="specs-form-grid">
                    <div class="row-fields">
                      <mat-form-field appearance="outline" class="half-width">
                        <mat-label>Stitch Count</mat-label>
                        <input matInput type="number" name="stitchCount" ngModel placeholder="e.g. 45000">
                      </mat-form-field>
                      <mat-form-field appearance="outline" class="half-width">
                        <mat-label>Dimensions</mat-label>
                        <input matInput name="dimensions" ngModel placeholder="e.g. 20 x 24 inches">
                      </mat-form-field>
                    </div>
                    <div class="row-fields">
                      <mat-form-field appearance="outline" class="half-width">
                        <mat-label>Stitch Density</mat-label>
                        <mat-select name="stitchDensity" ngModel="Standard">
                          <mat-option value="High Density">High Density</mat-option>
                          <mat-option value="Standard">Standard</mat-option>
                          <mat-option value="Light/Run">Light/Run</mat-option>
                        </mat-select>
                      </mat-form-field>
                      <mat-form-field appearance="outline" class="half-width">
                        <mat-label>Color Count</mat-label>
                        <input matInput type="number" name="colorCount" ngModel placeholder="e.g. 1">
                      </mat-form-field>
                    </div>
                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Optimal Fabric(s)</mat-label>
                      <mat-chip-grid #fabricGrid aria-label="Fabric selection">
                        <mat-chip-row *ngFor="let fabric of selectedFabrics()" (removed)="removeFabric(fabric)">
                          {{fabric}}
                          <button matChipRemove [attr.aria-label]="'remove ' + fabric" class="chip-remove-btn">
                            <span aria-hidden="true">&times;</span>
                          </button>
                        </mat-chip-row>
                        <input placeholder="Add fabric (Enter to add)..."
                               [matChipInputFor]="fabricGrid"
                               [matChipInputSeparatorKeyCodes]="separatorKeysCodes"
                               [matChipInputAddOnBlur]="addOnBlur"
                               (matChipInputTokenEnd)="addFabric($event)">
                      </mat-chip-grid>
                    </mat-form-field>

                    <mat-form-field appearance="outline" class="full-width">
                      <mat-label>Recommended Hoop Size</mat-label>
                      <input matInput name="hoopSize" ngModel placeholder="e.g. 200mm x 300mm or Jumbo">
                    </mat-form-field>

                    <!-- Recommended For Tags -->
                    <div class="tags-section">
                      <label class="field-label">Recommended For (Placement)</label>
                      <div class="predefined-tags">
                        <button 
                          type="button"
                          *ngFor="let tag of predefinedTags" 
                          class="tag-pill" 
                          [class.active]="selectedTags().includes(tag)"
                          (click)="toggleTag(tag)">
                          {{ tag }}
                        </button>
                      </div>
                      
                      <mat-form-field appearance="outline" class="full-width custom-tags-field">
                        <mat-label>Custom Placement Tags</mat-label>
                        <mat-chip-grid #tagGrid aria-label="Tag selection">
                          <mat-chip-row *ngFor="let tag of customSelectedTags()" (removed)="removeTag(tag)">
                            {{tag}}
                            <button matChipRemove [attr.aria-label]="'remove ' + tag" class="chip-remove-btn">
                              <span aria-hidden="true">&times;</span>
                            </button>
                          </mat-chip-row>
                          <input placeholder="Add custom tag..."
                                 [matChipInputFor]="tagGrid"
                                 [matChipInputSeparatorKeyCodes]="separatorKeysCodes"
                                 [matChipInputAddOnBlur]="addOnBlur"
                                 (matChipInputTokenEnd)="addCustomTag($event)">
                        </mat-chip-grid>
                        <mat-hint>Click predefined pills above or type custom ones here.</mat-hint>
                      </mat-form-field>
                    </div>

                    <!-- Included Formats -->
                    <div class="tags-section">
                      <label class="field-label">Included Formats (inside ZIP or selected files)</label>
                      <div class="predefined-tags">
                        <button 
                          type="button"
                          *ngFor="let fmt of commonFormats" 
                          class="tag-pill format-pill" 
                          [class.active]="selectedFormats().includes(fmt)"
                          (click)="toggleFormat(fmt)">
                          {{ fmt }}
                        </button>
                      </div>
                      <p class="checkbox-hint text-muted" *ngIf="!selectedFormats().length">
                        Select at least one format included in the download.
                      </p>
                    </div>
                  </div>
                </div>

                <!-- Right: File uploads & Canvas Stamp settings -->
                <div class="form-column files-column">
                  <!-- File 1: Original Clean Design File(s) (DST/PES/etc.) -->
                  <div class="file-dropzone glass-panel" [class.selected]="originalFiles().length">
                    <lucide-icon name="file-text" class="dropzone-icon"></lucide-icon>
                    <div class="dropzone-text">
                      <h4>Embroidery Stitch Maps (Clean Files)</h4>
                      <p class="text-muted" *ngIf="!originalFiles().length">Supports .dst, .pes, .exp, .jef, .hus, .vp3, .xxx, .emb, .emx, or .zip (Max 20MB each)</p>
                      <div class="selected-files-list" *ngIf="originalFiles().length">
                        <p class="filename" *ngFor="let file of originalFiles()">{{ file.name }} ({{ formatBytes(file.size) }})</p>
                      </div>
                    </div>
                    <button mat-stroked-button type="button" (click)="cleanFileInput.click()" class="file-select-btn">
                      {{ originalFiles().length ? 'Change Files' : 'Select Files' }}
                    </button>
                    <input 
                      #cleanFileInput 
                      type="file" 
                      multiple
                      (change)="onOriginalFileSelected($event)" 
                      style="display: none;" 
                      accept=".dst,.pes,.exp,.jef,.hus,.vp3,.xxx,.emb,.emx,.zip">
                  </div>

                  <!-- File 2: Clean Image Preview to stamp -->
                  <div class="file-dropzone glass-panel" [class.selected]="previewFile()">
                    <img *ngIf="imagePreviewUrl()" [src]="imagePreviewUrl()" class="preview-thumbnail-img">
                    <lucide-icon *ngIf="!imagePreviewUrl()" name="plus" class="dropzone-icon"></lucide-icon>
                    
                    <div class="dropzone-text">
                      <h4>Design Graphic Preview (Clean Image)</h4>
                      <p class="text-muted" *ngIf="!previewFile()">Supports JPG or PNG (Max 5MB). Will be watermarked.</p>
                      <p class="filename" *ngIf="previewFile()">{{ previewFile()?.name }} ({{ formatBytes(previewFile()?.size) }})</p>
                    </div>
                    <button mat-stroked-button type="button" (click)="imageFileInput.click()" class="file-select-btn">
                      {{ previewFile() ? 'Change Image' : 'Select Image' }}
                    </button>
                    <input 
                      #imageFileInput 
                      type="file" 
                      (change)="onPreviewFileSelected($event)" 
                      style="display: none;" 
                      accept="image/*">
                  </div>

                  <!-- Watermark settings -->
                  <div class="watermark-stamp-card glass-panel">
                    <mat-checkbox [(ngModel)]="autoWatermark" name="autoWatermark" [disabled]="true">
                      <strong>Auto-Stamp Diagonal Watermark</strong>
                    </mat-checkbox>
                    <p class="checkbox-hint text-muted">
                      Uses browser canvas processing to overlay diagonal translucent "MONOGRAM SHOP" stamps with soft shadows, preventing image scraping.
                    </p>
                  </div>
                </div>
              </div>

              <div class="form-actions">
                <button 
                  *ngIf="editingMonogramId()"
                  mat-stroked-button 
                  type="button" 
                  (click)="cancelEdit(uploadForm)"
                  [disabled]="isUploading()"
                  class="admin-cancel-btn">
                  <span>Cancel Edit</span>
                </button>
                <button 
                  mat-flat-button 
                  color="primary" 
                  type="submit" 
                  [disabled]="uploadForm.invalid || (!editingMonogramId() && (!originalFiles().length || !previewFile())) || isUploading()"
                  class="admin-submit-btn">
                  <span>{{ isUploading() ? 'Processing...' : (editingMonogramId() ? 'Update Design' : 'Publish to Catalog') }}</span>
                </button>
              </div>
            </form>
          </div>
        </mat-tab>

        <!-- TAB 2: BULK IMPORT -->
        <mat-tab label="Bulk Import">
          <div class="tab-content bulk-import-tab">
            <div class="bulk-import-header">
              <h2 class="section-title">Bulk Import From Excel</h2>
              <button mat-stroked-button type="button" (click)="downloadBulkImportTemplate()" class="template-download-btn">
                <lucide-icon name="download" class="btn-icon"></lucide-icon>
                <span>Download Template</span>
              </button>
            </div>

            <div *ngIf="bulkImportError()" class="error-banner">{{ bulkImportError() }}</div>
            <div *ngIf="bulkImportSuccess()" class="success-banner">{{ bulkImportSuccess() }}</div>

            <div class="bulk-upload-grid">
              <div class="file-dropzone glass-panel" [class.selected]="bulkMetadataFile()">
                <lucide-icon name="file-text" class="dropzone-icon"></lucide-icon>
                <div class="dropzone-text">
                  <h4>Product Metadata Sheet</h4>
                  <p class="text-muted" *ngIf="!bulkMetadataFile()">Upload .xlsx, .csv, or .tsv with a preview_image column.</p>
                  <p class="filename" *ngIf="bulkMetadataFile()">{{ bulkMetadataFile()?.name }} ({{ formatBytes(bulkMetadataFile()?.size) }})</p>
                </div>
                <button mat-stroked-button type="button" (click)="bulkMetadataInput.click()" class="file-select-btn">
                  {{ bulkMetadataFile() ? 'Change Sheet' : 'Select Sheet' }}
                </button>
                <input
                  #bulkMetadataInput
                  type="file"
                  (change)="onBulkMetadataSelected($event)"
                  style="display: none;"
                  accept=".xlsx,.csv,.tsv">
              </div>

              <div class="file-dropzone glass-panel" [class.selected]="bulkDesignFiles().length">
                <lucide-icon name="file-text" class="dropzone-icon"></lucide-icon>
                <div class="dropzone-text">
                  <h4>Embroidery Files</h4>
                  <p class="text-muted" *ngIf="!bulkDesignFiles().length">Select embroidery files or a ZIP archive. ZIP contents will be expanded and matched by product code.</p>
                  <p class="filename" *ngIf="bulkDesignFiles().length">{{ bulkDesignFiles().length }} file(s) selected</p>
                </div>
                <button mat-stroked-button type="button" (click)="bulkDesignInput.click()" class="file-select-btn">
                  {{ bulkDesignFiles().length ? 'Change Files' : 'Select Files' }}
                </button>
                <input
                  #bulkDesignInput
                  type="file"
                  multiple
                  (change)="onBulkDesignFilesSelected($event)"
                  style="display: none;"
                  accept=".dst,.pes,.exp,.jef,.hus,.vp3,.xxx,.emb,.emx,.zip">
              </div>

              <div class="file-dropzone glass-panel" [class.selected]="bulkPreviewFiles().length">
                <lucide-icon name="plus" class="dropzone-icon"></lucide-icon>
                <div class="dropzone-text">
                  <h4>Preview Images</h4>
                  <p class="text-muted" *ngIf="!bulkPreviewFiles().length">Select images named in the preview_image column.</p>
                  <p class="filename" *ngIf="bulkPreviewFiles().length">{{ bulkPreviewFiles().length }} image(s) selected</p>
                </div>
                <button mat-stroked-button type="button" (click)="bulkPreviewInput.click()" class="file-select-btn">
                  {{ bulkPreviewFiles().length ? 'Change Images' : 'Select Images' }}
                </button>
                <input
                  #bulkPreviewInput
                  type="file"
                  multiple
                  (change)="onBulkPreviewFilesSelected($event)"
                  style="display: none;"
                  accept="image/*">
              </div>
            </div>

            <div class="bulk-actions-row">
              <button
                mat-flat-button
                color="primary"
                type="button"
                (click)="publishBulkImport()"
                [disabled]="isBulkImporting() || !hasReadyBulkRows()"
                class="admin-submit-btn">
                <span>{{ isBulkImporting() ? 'Publishing...' : 'Publish Ready Products' }}</span>
              </button>
            </div>

            <div class="inventory-table-container glass-panel bulk-preview-table" *ngIf="bulkImportRows().length">
              <table class="inventory-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Price</th>
                    <th>Files</th>
                    <th>Preview</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    *ngFor="let row of bulkImportRows()"
                    [class.bulk-row-error]="row.status === 'error'"
                    [class.bulk-row-duplicate]="row.status === 'duplicate'"
                    [class.bulk-row-uploaded]="row.status === 'uploaded'">
                    <td class="col-name"><strong>{{ row.code }}</strong></td>
                    <td>{{ row.name }}</td>
                    <td>{{ row.price | appPrice }}</td>
                    <td>{{ row.designFiles.length }} file(s)</td>
                    <td>{{ row.previewImageName }}</td>
                    <td>
                      <span class="table-tag">{{ row.status }}</span>
                      <span class="bulk-message">{{ row.message }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        <!-- TAB 3: MANAGE INVENTORY -->
        <mat-tab label="Manage Inventory">
          <div class="tab-content inventory-tab">
            <h2 class="section-title">Product Catalog Inventory ({{ monograms().length }} items)</h2>
            
            <div class="inventory-table-container glass-panel">
              <table class="inventory-table">
                <thead>
                  <tr>
                    <th>Design Preview</th>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let mono of monograms()">
                    <td class="col-preview">
                      <div class="inventory-img-box">
                        <img [src]="mono.thumbnailUrl" [alt]="mono.name">
                      </div>
                    </td>
                    <td class="col-name">
                      <strong>{{ mono.name }}</strong>
                      <span class="mono-id-text">ID: {{ mono.id }}</span>
                    </td>
                    <td class="col-category">
                      <span class="table-tag">{{ mono.category }}</span>
                    </td>
                    <td class="col-price">
                      {{ mono.price | appPrice }}
                    </td>
                    <td class="col-actions">
                      <div class="actions-row">
                        <button 
                          mat-icon-button 
                          color="primary" 
                          (click)="editMonogram(mono, uploadForm)" 
                          title="Edit monogram">
                          <lucide-icon name="edit-2" class="edit-icon"></lucide-icon>
                        </button>
                        <button 
                          mat-icon-button 
                          color="warn" 
                          (click)="deleteMonogram(mono.id, mono.name)" 
                          title="Delete monogram">
                          <lucide-icon name="trash-2" class="delete-icon"></lucide-icon>
                        </button>
                      </div>
                    </td>
                  </tr>
                  <tr *ngIf="monograms().length === 0">
                    <td colspan="5" class="empty-table-row">No monograms published yet.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        <!-- TAB 4: CUSTOMER ORDERS -->
        <mat-tab label="Customer Orders">
          <div class="tab-content orders-tab">
            <h2 class="section-title">Purchase Verifications & Order Manager</h2>
            
            <div class="orders-table-container glass-panel">
              <table class="orders-table">
                <thead>
                  <tr>
                    <th>Ordered Item</th>
                    <th>Customer Email</th>
                    <th>Date</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let purchase of purchases()">
                    <td class="col-item">
                      <strong>{{ purchase.monogramName }}</strong>
                      <span class="mono-id-text">ID: {{ purchase.monogramId }}</span>
                    </td>
                    <td class="col-email">
                      <code>{{ purchase.userEmail }}</code>
                    </td>
                    <td class="col-date">
                      {{ formatDate(purchase.createdAt) | date:'medium' }}
                    </td>
                    <td class="col-price">
                      {{ purchase.price | appPrice }}
                    </td>
                    <td class="col-status">
                      <span class="status-badge" [class.paid]="purchase.paid">
                        <lucide-icon [name]="purchase.paid ? 'check-circle' : 'clock'" class="badge-icon"></lucide-icon>
                        <span>{{ purchase.paid ? 'PAID & UNLOCKED' : 'PENDING PAYMENT' }}</span>
                      </span>
                    </td>
                    <td class="col-actions">
                      <div class="actions-row">
                        <!-- Mark as Paid -->
                        <button 
                          *ngIf="!purchase.paid"
                          mat-flat-button 
                          (click)="approveOrder(purchase.id)" 
                          class="approve-btn small-btn">
                          <lucide-icon name="check-circle" class="btn-icon"></lucide-icon>
                          <span>Mark as Paid</span>
                        </button>
                        
                        <!-- Delete Order -->
                        <button 
                          mat-stroked-button 
                          (click)="deleteOrder(purchase.id)" 
                          class="cancel-btn small-btn"
                          title="Delete Order">
                          <lucide-icon name="trash-2" class="btn-icon"></lucide-icon>
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                  <tr *ngIf="purchases().length === 0">
                    <td colspan="6" class="empty-table-row">No orders recorded in database.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        <!-- TAB 5: HOMEPAGE SETTINGS -->
        <mat-tab label="Homepage Settings">
          <div class="tab-content settings-tab">
            <h2 class="section-title">Configure Homepage Layout & Showcases</h2>
            
            <div class="settings-form glass-panel">
              <!-- Global Toggle -->
              <div class="settings-row global-toggle">
                <div class="toggle-info">
                  <strong>Enable Live Designs for Hero Slideshow & Design Gallery</strong>
                  <p class="text-muted">When active, the top Hero Slideshow and the Design Gallery grid below it will use your live database designs. Note: The Featured, Trending, and New Arrival showcase tabs are entirely separate and use the selections below.</p>
                </div>
                <button
                  type="button"
                  class="source-switch"
                  [class.active]="homepageSettings().useLiveHomeDesigns"
                  [attr.aria-pressed]="homepageSettings().useLiveHomeDesigns"
                  (click)="toggleUseLiveHomeDesigns(!homepageSettings().useLiveHomeDesigns)">
                  <span class="switch-track"><span class="switch-thumb"></span></span>
                  <span>{{ homepageSettings().useLiveHomeDesigns ? 'Live Previews Active' : 'Curated Defaults Active' }}</span>
                </button>
              </div>

              <!-- Save Settings Button -->
              <div class="settings-action-row">
                <button
                  mat-flat-button
                  color="primary"
                  [disabled]="isSavingSettings()"
                  (click)="saveHomepageSettings()"
                  class="save-settings-btn">
                  <lucide-icon name="check-circle" class="btn-icon"></lucide-icon>
                  <span>{{ isSavingSettings() ? 'Saving Layout...' : 'Save Homepage Layout' }}</span>
                </button>
              </div>
            </div>

            <!-- Monogram Selection List -->
            <div class="settings-monograms-panel glass-panel">
              <h3 class="panel-subtitle">Select Showcase & Featured Monograms</h3>
              <p class="text-muted">Choose which live monograms should be highlighted in different sections of the homepage.</p>
              
              <div class="settings-table-container">
                <table class="settings-table">
                  <thead>
                    <tr>
                      <th>Preview</th>
                      <th>Design Name</th>
                      <th>Category</th>
                      <th class="text-center">Featured Tab (Popular Showcase)</th>
                      <th class="text-center">Hero Slideshow (Showcase Gallery)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr *ngFor="let mono of monograms()">
                      <td class="col-preview">
                        <div class="inventory-img-box">
                          <img [src]="mono.thumbnailUrl" [alt]="mono.name">
                        </div>
                      </td>
                      <td class="col-name">
                        <strong>{{ mono.name }}</strong>
                        <span class="mono-id-text">ID: {{ mono.id }}</span>
                      </td>
                      <td class="col-category">
                        <span class="table-tag">{{ mono.category }}</span>
                      </td>
                      <td class="col-toggle text-center">
                        <mat-checkbox
                          [checked]="homepageSettings().featuredDesignIds.includes(mono.id)"
                          (change)="toggleFeaturedDesign(mono.id)">
                        </mat-checkbox>
                      </td>
                      <td class="col-toggle text-center">
                        <mat-checkbox
                          [checked]="homepageSettings().showcaseDesignIds.includes(mono.id)"
                          (change)="toggleShowcaseDesign(mono.id)">
                        </mat-checkbox>
                      </td>
                    </tr>
                    <tr *ngIf="monograms().length === 0">
                      <td colspan="5" class="empty-table-row">No monograms available to select.</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Save settings at the bottom of the list for usability -->
              <div class="settings-action-row table-save-row" style="margin-top: 24px; display: flex; justify-content: flex-end;">
                <button
                  mat-flat-button
                  color="primary"
                  [disabled]="isSavingSettings()"
                  (click)="saveHomepageSettings()"
                  class="save-settings-btn">
                  <lucide-icon name="check-circle" class="btn-icon"></lucide-icon>
                  <span>{{ isSavingSettings() ? 'Saving Layout...' : 'Save Homepage Layout' }}</span>
                </button>
              </div>
            </div>
          </div>
        </mat-tab>
      </mat-tab-group>
    </div>
  `,
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private readonly monogramService = inject(MonogramBaseService);
  private readonly purchaseService = inject(PurchaseBaseService);
  private readonly watermarkService = inject(WatermarkService);

  readonly categories = ['Floral', 'Geometric', 'Borders', 'Alphabets'];
  readonly autoWatermark = true;

  readonly monograms = signal<Monogram[]>([]);
  readonly purchases = signal<Purchase[]>([]);
  readonly homepageSettings = signal<HomepageSettings>({
    useLiveHomeDesigns: false,
    featuredDesignIds: [],
    showcaseDesignIds: []
  });
  readonly isSavingSettings = signal<boolean>(false);

  readonly currencyCode = environment.currency || 'USD';
  readonly currencySymbol = environment.currencySymbol || '$';

  // File attachments state
  readonly originalFiles = signal<File[]>([]);
  readonly previewFile = signal<File | null>(null);
  readonly imagePreviewUrl = signal<string | null>(null);

  // Status flags
  readonly isUploading = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);
  readonly uploadSuccess = signal<string | null>(null);

  // Edit Mode & Chip state
  readonly activeTabIndex = signal<number>(0);
  readonly editingMonogramId = signal<string | null>(null);
  readonly selectedTags = signal<string[]>([]);
  readonly selectedFabrics = signal<string[]>([]);
  readonly addOnBlur = true;
  readonly separatorKeysCodes: number[] = [ENTER, COMMA];
  readonly predefinedTags = [
    'Agbada (Chest)',
    'Senator/Kaftan (Placket)',
    'Fila (Cap)',
    'Sleeve',
    'Pocket/Cuff',
    'Hand',
    'Aso Oke Optimized'
  ];
  readonly commonFormats = ['DST', 'PES', 'EXP', 'JEF', 'HUS', 'VP3', 'XXX', 'EMB', 'EMX'];
  readonly selectedFormats = signal<string[]>([]);
  readonly bulkMetadataFile = signal<File | null>(null);
  readonly bulkDesignFiles = signal<File[]>([]);
  readonly bulkPreviewFiles = signal<File[]>([]);
  readonly bulkImportRows = signal<BulkImportRow[]>([]);
  readonly bulkImportError = signal<string | null>(null);
  readonly bulkImportSuccess = signal<string | null>(null);
  readonly isBulkImporting = signal<boolean>(false);

  private subs: Subscription[] = [];

  ngOnInit(): void {
    // 1. Subscribe to published monograms list
    this.subs.push(
      this.monogramService.getMonograms().subscribe({
        next: (list) => {
          this.monograms.set(list);
          if (this.bulkMetadataFile() && !this.isBulkImporting()) {
            void this.rebuildBulkImportRows();
          }
        },
        error: (err) => console.error('Failed to load inventory in admin:', err)
      })
    );

    // 2. Subscribe to purchase orders list
    this.subs.push(
      this.purchaseService.getAllPurchasesForAdmin().subscribe({
        next: (list) => {
          // Sort orders: pending first, then by date descending
          const sorted = [...list].sort((a, b) => {
            if (a.paid && !b.paid) return 1;
            if (!a.paid && b.paid) return -1;
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
          this.purchases.set(sorted);
        },
        error: (err) => console.error('Failed to load orders in admin:', err)
      })
    );

    // 3. Subscribe to homepage settings
    this.subs.push(
      this.monogramService.getHomepageSettings().subscribe({
        next: (settings) => {
          if (settings) {
            this.homepageSettings.set(settings);
          }
        },
        error: (err) => console.error('Failed to load homepage settings:', err)
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  toggleFeaturedDesign(id: string): void {
    const current = { ...this.homepageSettings() };
    const ids = current.featuredDesignIds || [];
    if (ids.includes(id)) {
      current.featuredDesignIds = ids.filter(x => x !== id);
    } else {
      current.featuredDesignIds = [...ids, id];
    }
    this.homepageSettings.set(current);
  }

  toggleShowcaseDesign(id: string): void {
    const current = { ...this.homepageSettings() };
    const ids = current.showcaseDesignIds || [];
    if (ids.includes(id)) {
      current.showcaseDesignIds = ids.filter(x => x !== id);
    } else {
      current.showcaseDesignIds = [...ids, id];
    }
    this.homepageSettings.set(current);
  }

  toggleUseLiveHomeDesigns(val: boolean): void {
    const current = { ...this.homepageSettings() };
    current.useLiveHomeDesigns = val;
    this.homepageSettings.set(current);
  }

  async saveHomepageSettings(): Promise<void> {
    this.isSavingSettings.set(true);
    try {
      await this.monogramService.updateHomepageSettings(this.homepageSettings());
      alert('Homepage settings saved successfully!');
    } catch (err: any) {
      console.error(err);
      alert('Failed to save settings: ' + err.message);
    } finally {
      this.isSavingSettings.set(false);
    }
  }

  onOriginalFileSelected(event: any): void {
    const files = Array.from(event.target.files || []) as File[];
    if (files.length) {
      const maxSize = 20 * 1024 * 1024; // 20MB
      const oversizedFile = files.find(file => file.size > maxSize);
      if (oversizedFile) {
        this.uploadError.set(`Embroidery file "${oversizedFile.name}" is too large (${this.formatBytes(oversizedFile.size)}). Maximum allowed is 20MB per file.`);
        this.originalFiles.set([]);
        event.target.value = '';
        return;
      }
      this.uploadError.set(null);
      this.originalFiles.set(files);

      // Auto-detect formats from all selected files, except zip bundles.
      const detectedFormats = files
        .map(file => file.name.split('.').pop()?.toUpperCase())
        .filter((ext): ext is string => !!ext && ext !== 'ZIP' && this.commonFormats.includes(ext));

      this.selectedFormats.update(formats => Array.from(new Set([...formats, ...detectedFormats])));
    }
  }

  onPreviewFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        this.uploadError.set(`Preview image is too large (${this.formatBytes(file.size)}). Maximum allowed is 5MB.`);
        this.previewFile.set(null);
        this.imagePreviewUrl.set(null);
        event.target.value = '';
        return;
      }
      this.uploadError.set(null);
      this.previewFile.set(file);

      // Generate inline object url to preview thumbnail before upload
      const reader = new FileReader();
      reader.onload = (e) => {
        this.imagePreviewUrl.set(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  async onBulkMetadataSelected(event: any): Promise<void> {
    const file = event.target.files?.[0] as File | undefined;
    if (!file) return;

    this.bulkImportError.set(null);
    this.bulkImportSuccess.set(null);
    this.bulkMetadataFile.set(file);
    await this.rebuildBulkImportRows();
  }

  async onBulkDesignFilesSelected(event: any): Promise<void> {
    const selectedFiles = Array.from(event.target.files || []) as File[];
    const files = await this.expandBulkDesignFiles(selectedFiles);
    const oversizedFile = files.find(file => file.size > 20 * 1024 * 1024);
    if (oversizedFile) {
      this.bulkImportError.set(`Embroidery file "${oversizedFile.name}" is too large (${this.formatBytes(oversizedFile.size)}). Maximum allowed is 20MB per file.`);
      this.bulkDesignFiles.set([]);
      event.target.value = '';
      await this.rebuildBulkImportRows();
      return;
    }

    this.bulkImportError.set(null);
    this.bulkImportSuccess.set(null);
    this.bulkDesignFiles.set(files);
    await this.rebuildBulkImportRows();
  }

  private async expandBulkDesignFiles(files: File[]): Promise<File[]> {
    const expandedFiles: File[] = [];

    for (const file of files) {
      if (!file.name.toLowerCase().endsWith('.zip')) {
        expandedFiles.push(file);
        continue;
      }

      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files).filter(entry => !entry.dir);

      for (const entry of entries) {
        const entryFileName = entry.name.split(/[\\/]/).pop() || entry.name;
        const extension = entryFileName.split('.').pop()?.toUpperCase();
        if (!extension || !this.commonFormats.includes(extension)) continue;

        const blob = await entry.async('blob');
        expandedFiles.push(new File([blob], entryFileName, { type: 'application/octet-stream' }));
      }
    }

    return expandedFiles;
  }

  async onBulkPreviewFilesSelected(event: any): Promise<void> {
    const files = Array.from(event.target.files || []) as File[];
    const oversizedFile = files.find(file => file.size > 5 * 1024 * 1024);
    if (oversizedFile) {
      this.bulkImportError.set(`Preview image "${oversizedFile.name}" is too large (${this.formatBytes(oversizedFile.size)}). Maximum allowed is 5MB per image.`);
      this.bulkPreviewFiles.set([]);
      event.target.value = '';
      await this.rebuildBulkImportRows();
      return;
    }

    this.bulkImportError.set(null);
    this.bulkImportSuccess.set(null);
    this.bulkPreviewFiles.set(files);
    await this.rebuildBulkImportRows();
  }

  hasReadyBulkRows(): boolean {
    return this.bulkImportRows().some(row => row.status === 'ready');
  }

  customSelectedTags(): string[] {
    return this.selectedTags().filter(tag => !this.predefinedTags.includes(tag));
  }

  downloadBulkImportTemplate(): void {
    const headers = [
      'code',
      'name',
      'category',
      'price',
      'description',
      'preview_image',
      'dimensions',
      'stitch_count',
      'stitch_density',
      'fabrics',
      'tags',
      'formats',
      'color_count',
      'hoop_size'
    ];
    const rows = [
      headers,
      [
        'PF_023',
        'Royal Pocket Front',
        'Borders',
        '7500',
        'Grouped embroidery files for pocket and front placement.',
        'PF_023.png',
        'Varies by included file',
        '',
        'Standard',
        'Agbada, Senator/Kaftan, Shirts',
        'Pocket/Cuff, Hand',
        'DST, PES',
        '',
        'Varies by included file'
      ]
    ];

    const worksheetRows = rows.map(row => `
      <Row>${row.map(cell => `<Cell><Data ss:Type="String">${this.escapeXml(cell)}</Data></Cell>`).join('')}</Row>
    `).join('');
    const workbookXml = `<?xml version="1.0"?>
      <?mso-application progid="Excel.Sheet"?>
      <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
        xmlns:o="urn:schemas-microsoft-com:office:office"
        xmlns:x="urn:schemas-microsoft-com:office:excel"
        xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
        <Worksheet ss:Name="Bulk Import">
          <Table>${worksheetRows}</Table>
        </Worksheet>
      </Workbook>`;

    this.triggerBlobDownload(
      new Blob([workbookXml], { type: 'application/vnd.ms-excel' }),
      'monogram-bulk-import-template.xls'
    );
  }

  async publishBulkImport(): Promise<void> {
    const readyRows = this.bulkImportRows().filter(row => row.status === 'ready');
    if (!readyRows.length) {
      this.bulkImportError.set('No ready products to publish. Fix the rows marked as error first.');
      return;
    }

    this.isBulkImporting.set(true);
    this.bulkImportError.set(null);
    this.bulkImportSuccess.set(null);

    let uploadedCount = 0;
    const watermarkedPreviewCache = new Map<string, File>();
    try {
      for (const row of readyRows) {
        this.updateBulkRowStatus(row.code, 'ready', 'Uploading...');
        const watermarkedImageFile = await this.getWatermarkedBulkPreview(row, watermarkedPreviewCache);
        const originalUploadFile = await this.createOriginalUploadFile(row.designFiles, row.name);
        await this.monogramService.uploadMonogram(this.toBulkMonogramMetadata(row), originalUploadFile, watermarkedImageFile);
        uploadedCount++;
        this.updateBulkRowStatus(row.code, 'uploaded', 'Published');
      }

      this.bulkImportSuccess.set(`Successfully published ${uploadedCount} product(s).`);
    } catch (err: any) {
      console.error(err);
      this.bulkImportError.set('Bulk import failed: ' + err.message);
    } finally {
      this.isBulkImporting.set(false);
    }
  }

  private async getWatermarkedBulkPreview(row: BulkImportRow, cache: Map<string, File>): Promise<File> {
    const cacheKey = row.previewImageName.toLowerCase();
    const cachedFile = cache.get(cacheKey);
    if (cachedFile) return cachedFile;

    const watermarkedFile = await this.watermarkService.watermarkImage(row.previewImageFile!, 'MONOGRAM SHOP');
    cache.set(cacheKey, watermarkedFile);
    return watermarkedFile;
  }

  private async rebuildBulkImportRows(): Promise<void> {
    const metadataFile = this.bulkMetadataFile();
    if (!metadataFile) {
      this.bulkImportRows.set([]);
      return;
    }

    try {
      const metadataRows = await this.readBulkMetadataFile(metadataFile);
      const designFilesByCode = this.groupFilesByProductCode(this.bulkDesignFiles());
      const previewFilesByName = new Map(
        this.bulkPreviewFiles().map(file => [file.name.toLowerCase(), file])
      );
      const existingProductCodes = this.getExistingProductCodeMap();

      const rows = metadataRows.map(row => this.buildBulkImportRow(row, designFilesByCode, previewFilesByName, existingProductCodes));
      this.bulkImportRows.set(rows);
    } catch (err: any) {
      console.error(err);
      this.bulkImportRows.set([]);
      this.bulkImportError.set('Could not read metadata sheet: ' + err.message);
    }
  }

  private async readBulkMetadataFile(file: File): Promise<Record<string, any>[]> {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === 'xlsx') {
      const rows = await readSheet(file);
      return this.rowsToObjects(rows);
    }

    if (ext === 'csv' || ext === 'tsv') {
      const delimiter = ext === 'tsv' ? '\t' : ',';
      const rows = (await file.text())
        .split(/\r?\n/)
        .filter(line => line.trim())
        .map(line => this.parseDelimitedLine(line, delimiter));
      return this.rowsToObjects(rows);
    }

    throw new Error('Please upload an .xlsx, .csv, or .tsv file.');
  }

  private rowsToObjects(rows: any[][]): Record<string, any>[] {
    if (!rows.length) return [];
    const headers = rows[0].map(header => this.normalizeBulkHeader(header));
    return rows.slice(1).map(row => {
      const item: Record<string, any> = {};
      headers.forEach((header, index) => {
        if (header) item[header] = row[index];
      });
      return item;
    });
  }

  private buildBulkImportRow(
    metadata: Record<string, any>,
    designFilesByCode: Map<string, File[]>,
    previewFilesByName: Map<string, File>,
    existingProductCodes: Map<string, string>
  ): BulkImportRow {
    const rawCode = this.pickBulkValue(metadata, ['code', 'productCode', 'product_code', 'sku']);
    const code = rawCode ? this.extractProductCode(String(rawCode)) : '';
    const designFiles = code ? (designFilesByCode.get(code) || []) : [];
    const previewImageName = String(this.pickBulkValue(metadata, ['previewImage', 'preview_image', 'image', 'thumbnail']) || '').trim();
    const previewImageFile = previewImageName ? previewFilesByName.get(previewImageName.toLowerCase()) : undefined;
    const availableFormats = this.splitBulkList(this.pickBulkValue(metadata, ['formats', 'availableFormats', 'available_formats']));
    const detectedFormats = this.detectFormatsFromFiles(designFiles);
    const price = this.toOptionalNumber(this.pickBulkValue(metadata, ['price', 'amount'])) ?? 0;
    const existingMonogramId = code ? existingProductCodes.get(code) : undefined;
    const errors = [
      !code ? 'Missing product code.' : '',
      !designFiles.length ? 'No matching embroidery files.' : '',
      !previewImageName ? 'Missing preview_image.' : '',
      previewImageName && !previewImageFile ? `Missing preview image file "${previewImageName}".` : '',
      price <= 0 ? 'Price must be greater than 0.' : ''
    ].filter(Boolean);

    return {
      code,
      name: String(this.pickBulkValue(metadata, ['name', 'title', 'productName', 'product_name']) || code || 'Unnamed Product'),
      category: String(this.pickBulkValue(metadata, ['category', 'type']) || 'Alphabets'),
      price,
      description: String(this.pickBulkValue(metadata, ['description', 'desc', 'details']) || `Machine embroidery files for ${code}.`),
      dimensions: this.toOptionalString(this.pickBulkValue(metadata, ['dimensions', 'size', 'optimalSize', 'optimal_size'])),
      stitchCount: this.toOptionalNumber(this.pickBulkValue(metadata, ['stitchCount', 'stitch_count', 'stitches'])),
      stitchDensity: this.toOptionalString(this.pickBulkValue(metadata, ['stitchDensity', 'stitch_density', 'density'])) || 'Standard',
      optimalFabric: this.splitBulkList(this.pickBulkValue(metadata, ['fabrics', 'fabric', 'optimalFabric', 'optimal_fabric'])),
      tags: this.splitBulkList(this.pickBulkValue(metadata, ['tags', 'placement', 'placements', 'recommendedFor', 'recommended_for'])),
      availableFormats: availableFormats.length ? availableFormats : detectedFormats,
      colorCount: this.toOptionalNumber(this.pickBulkValue(metadata, ['colorCount', 'color_count', 'colors', 'threadColors', 'thread_colors'])),
      hoopSize: this.toOptionalString(this.pickBulkValue(metadata, ['hoopSize', 'hoop_size', 'hoop'])),
      previewImageName,
      previewImageFile,
      designFiles,
      existingMonogramId,
      status: errors.length ? 'error' : (existingMonogramId ? 'duplicate' : 'ready'),
      message: errors.length ? errors.join(' ') : (existingMonogramId ? `Duplicate: already exists as ${existingMonogramId}. Skipped by default.` : '')
    };
  }

  private toBulkMonogramMetadata(row: BulkImportRow): Partial<Monogram> {
    return {
      name: row.name,
      productCode: row.code,
      price: row.price,
      category: row.category,
      description: row.description,
      stitchCount: row.stitchCount,
      dimensions: row.dimensions,
      stitchDensity: row.stitchDensity,
      optimalFabric: row.optimalFabric,
      colorCount: row.colorCount,
      hoopSize: row.hoopSize,
      tags: row.tags,
      availableFormats: row.availableFormats
    };
  }

  private updateBulkRowStatus(code: string, status: BulkImportRow['status'], message: string): void {
    this.bulkImportRows.update(rows => rows.map(row => row.code === code ? { ...row, status, message } : row));
  }

  private getExistingProductCodeMap(): Map<string, string> {
    const existing = new Map<string, string>();
    this.monograms().forEach(monogram => {
      const code = monogram.productCode || this.extractProductCode(monogram.name);
      if (code && !existing.has(code)) {
        existing.set(code, monogram.id);
      }
    });
    return existing;
  }

  // Chip management for Fabrics
  addFabric(event: MatChipInputEvent): void {
    const value = (event.value || '').trim();
    if (value) {
      this.selectedFabrics.update(fabrics => [...fabrics, value]);
    }
    event.chipInput!.clear();
  }

  removeFabric(fabric: string): void {
    this.selectedFabrics.update(fabrics => fabrics.filter(f => f !== fabric));
  }

  // Chip management for Tags (Recommended For)
  toggleTag(tag: string): void {
    this.selectedTags.update(tags => {
      if (tags.includes(tag)) {
        return tags.filter(t => t !== tag);
      }
      return [...tags, tag];
    });
  }

  addCustomTag(event: MatChipInputEvent): void {
    const value = (event.value || '').trim();
    if (value) {
      this.selectedTags.update(tags => {
        if (!tags.includes(value)) {
          return [...tags, value];
        }
        return tags;
      });
    }
    event.chipInput!.clear();
  }

  removeTag(tag: string): void {
    this.selectedTags.update(tags => tags.filter(t => t !== tag));
  }

  toggleFormat(format: string): void {
    this.selectedFormats.update(formats => {
      if (formats.includes(format)) {
        return formats.filter(f => f !== format);
      }
      return [...formats, format];
    });
  }

  editMonogram(mono: Monogram, form: any): void {
    this.activeTabIndex.set(0); // Switch to Upload/Edit tab
    this.editingMonogramId.set(mono.id);
    this.selectedTags.set(mono.tags || []);
    this.selectedFabrics.set(mono.optimalFabric || []);
    this.selectedFormats.set(mono.availableFormats || []);

    form.resetForm({
      name: mono.name,
      price: mono.price,
      category: mono.category,
      description: mono.description,
      stitchCount: mono.stitchCount,
      dimensions: mono.dimensions,
      stitchDensity: mono.stitchDensity,
      colorCount: mono.colorCount,
      hoopSize: mono.hoopSize
    });

    // Clear files for edit (unless they want to re-upload)
    this.originalFiles.set([]);
    this.previewFile.set(null);
    this.imagePreviewUrl.set(mono.thumbnailUrl);
    this.uploadSuccess.set(null);
    this.uploadError.set(null);

    // Scroll to top to show the form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(form: any): void {
    this.editingMonogramId.set(null);
    this.selectedTags.set([]);
    this.selectedFabrics.set([]);
    this.selectedFormats.set([]);
    this.originalFiles.set([]);
    this.previewFile.set(null);
    this.imagePreviewUrl.set(null);
    form.resetForm({
      category: 'Alphabets'
    });
    this.activeTabIndex.set(1); // Switch back to Manage Inventory tab
  }

  async onUploadSubmit(form: any): Promise<void> {
    const cleanFiles = this.originalFiles();
    const cleanImage = this.previewFile();
    const formValue = form.value;
    const isEdit = !!this.editingMonogramId();

    if (!isEdit && (!cleanFiles.length || !cleanImage)) {
      this.uploadError.set('Please select the clean design file(s) and a preview image.');
      return;
    }

    this.isUploading.set(true);
    this.uploadError.set(null);
    this.uploadSuccess.set(null);

    try {
      const metadata: Partial<Monogram> = {
        name: formValue.name,
        productCode: this.extractProductCode(formValue.name) || undefined,
        price: Number(formValue.price),
        category: formValue.category,
        description: formValue.description,
        stitchCount: formValue.stitchCount ? Number(formValue.stitchCount) : undefined,
        dimensions: formValue.dimensions,
        stitchDensity: formValue.stitchDensity,
        optimalFabric: this.selectedFabrics(),
        colorCount: formValue.colorCount ? Number(formValue.colorCount) : undefined,
        hoopSize: formValue.hoopSize,
        tags: this.selectedTags(),
        availableFormats: this.selectedFormats()
      };

      if (isEdit) {
        // Update existing
        const replacementImageFile = cleanImage
          ? await this.watermarkService.watermarkImage(cleanImage, 'MONOGRAM SHOP')
          : undefined;
        const replacementOriginalFile = cleanFiles.length
          ? await this.createOriginalUploadFile(cleanFiles, formValue.name)
          : undefined;
        await this.monogramService.updateMonogram(
          this.editingMonogramId()!,
          metadata,
          replacementOriginalFile,
          replacementImageFile
        );

        this.uploadSuccess.set(`Successfully updated "${formValue.name}"!`);
      } else {
        // Create new
        const watermarkedImageFile = await this.watermarkService.watermarkImage(cleanImage!, 'MONOGRAM SHOP');
        const originalUploadFile = await this.createOriginalUploadFile(cleanFiles, formValue.name);
        await this.monogramService.uploadMonogram(metadata, originalUploadFile, watermarkedImageFile);
        this.uploadSuccess.set(`Successfully published "${formValue.name}" to the monogram store!`);
      }

      // 3. Reset state
      this.editingMonogramId.set(null);
      this.selectedTags.set([]);
      this.selectedFabrics.set([]);
      this.selectedFormats.set([]);
      this.originalFiles.set([]);
      this.previewFile.set(null);
      this.imagePreviewUrl.set(null);
      form.resetForm({
        category: 'Alphabets'
      });
      this.activeTabIndex.set(1); // Switch back to Manage Inventory tab to see results!
    } catch (err: any) {
      console.error(err);
      this.uploadError.set('Upload failed: ' + err.message);
    } finally {
      this.isUploading.set(false);
    }
  }

  async deleteMonogram(id: string, name: string): Promise<void> {
    if (!confirm(`Are you absolutely sure you want to delete the monogram "${name}"? This action is permanent.`)) {
      return;
    }

    try {
      await this.monogramService.deleteMonogram(id);
      alert('Monogram deleted successfully.');
    } catch (err: any) {
      console.error(err);
      alert('Failed to delete monogram: ' + err.message);
    }
  }

  async approveOrder(purchaseId: string): Promise<void> {
    try {
      await this.purchaseService.markAsPaid(purchaseId);
      
      // Update local state immediately
      this.purchases.update(list => 
        list.map(p => p.id === purchaseId ? { ...p, paid: true, paidAt: new Date() } : p)
      );
      
      alert('Success! Order has been marked as PAID and is now unlocked for the customer.');
    } catch (err: any) {
      console.error(err);
      alert('Failed to approve order payment: ' + err.message);
    }
  }

  async deleteOrder(purchaseId: string): Promise<void> {
    if (!confirm('Are you sure you want to delete/cancel this customer order receipt?')) {
      return;
    }

    try {
      await this.purchaseService.deletePurchase(purchaseId);
    } catch (err: any) {
      console.error(err);
      alert('Failed to delete order receipt: ' + err.message);
    }
  }

  formatDate(date: any): any {
    console.log(date);
    // debugger;
    if (!date) return '';

    // 1. If it's a Firestore Timestamp with toDate() function
    if (typeof date.toDate === 'function') {
      return date.toDate();
    }

    // 2. If it is an object or string whose toString() contains "Timestamp("
    if (typeof date.toString === 'function') {
      const str = date.toString();
      if (str && str.includes('Timestamp(')) {
        const match = str.match(/seconds=(\d+)/);
        if (match && match[1]) {
          return new Date(parseInt(match[1], 10) * 1000);
        }
      }
    }

    // 3. If it's a plain object serialized with seconds and nanoseconds (e.g., after SSR/hydration)
    if (typeof date === 'object' && 'seconds' in date && date.seconds) {
      return new Date(date.seconds * 1000);
    }

    // 4. If it is a string representation "Timestamp(seconds=..., nanoseconds=...)" or a date string
    if (typeof date === 'string') {
      if (date.includes('Timestamp(')) {
        const match = date.match(/seconds=(\d+)/);
        if (match && match[1]) {
          return new Date(parseInt(match[1], 10) * 1000);
        }
      }
      const parsed = Date.parse(date);
      if (!isNaN(parsed)) {
        return new Date(parsed);
      }
    }

    return date;
  }

  formatBytes(bytes: number | undefined): string {
    if (!bytes) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  private groupFilesByProductCode(files: File[]): Map<string, File[]> {
    const groups = new Map<string, File[]>();
    files.forEach(file => {
      const code = this.extractProductCode(file.name);
      if (!code) return;
      if (!groups.has(code)) groups.set(code, []);
      groups.get(code)!.push(file);
    });
    return groups;
  }

  private extractProductCode(value: string): string {
    const baseName = value.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || value;
    const match = baseName.match(/(?:^|[^a-z0-9])([a-z]{1,5})[\s_-]?(\d{2,5})(?=$|[^0-9])/i);
    if (!match) return '';
    return `${match[1].toUpperCase()}_${match[2].padStart(3, '0')}`;
  }

  private detectFormatsFromFiles(files: File[]): string[] {
    return Array.from(new Set(
      files
        .map(file => file.name.split('.').pop()?.toUpperCase())
        .filter((ext): ext is string => !!ext && ext !== 'ZIP' && this.commonFormats.includes(ext))
    )).sort();
  }

  private parseDelimitedLine(line: string, delimiter: string): string[] {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      const next = line[i + 1];

      if (char === '"' && next === '"') {
        current += '"';
        i++;
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    cells.push(current.trim());
    return cells;
  }

  private normalizeBulkHeader(value: any): string {
    return String(value || '')
      .trim()
      .replace(/^\uFEFF/, '')
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, char) => char.toUpperCase())
      .replace(/^[A-Z]/, char => char.toLowerCase());
  }

  private pickBulkValue(row: Record<string, any>, keys: string[]): any {
    for (const key of keys) {
      const normalizedKey = this.normalizeBulkHeader(key);
      const value = row[normalizedKey];
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        return value;
      }
    }
    return undefined;
  }

  private splitBulkList(value: any): string[] {
    if (value === undefined || value === null || value === '') return [];
    if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
    return String(value)
      .split(/[,\n;|]+/)
      .map(item => item.trim())
      .filter(Boolean);
  }

  private toOptionalNumber(value: any): number | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const parsed = Number(String(value).replace(/,/g, '').trim());
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  private toOptionalString(value: any): string | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    return String(value).trim();
  }

  private triggerBlobDownload(blob: Blob, fileName: string): void {
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }

  private escapeXml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  private async createOriginalUploadFile(files: File[], designName: string): Promise<File> {
    if (files.length === 1 && files[0].name.toLowerCase().endsWith('.zip')) {
      return files[0];
    }

    if (files.length === 1) {
      return files[0];
    }

    const zip = new JSZip();
    files.forEach(file => {
      zip.file(file.name, file);
    });

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    const fileName = `${this.slugifyFileName(designName || 'monogram-design')}-files.zip`;
    return new File([blob], fileName, { type: 'application/zip' });
  }

  private slugifyFileName(value: string): string {
    return value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'monogram-design';
  }
}
