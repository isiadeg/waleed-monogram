import { Component, inject, Inject, signal, computed, OnInit, OnDestroy, ViewChild, TemplateRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule, MatChipInputEvent } from '@angular/material/chips';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatIconModule } from '@angular/material/icon';
import { COMMA, ENTER } from '@angular/cdk/keycodes';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { PurchaseBaseService } from '../../services/purchase.base.service';
import { CategoryBaseService } from '../../services/category.base.service';
import { WatermarkService } from '../../services/watermark.service';

@Component({
  selector: 'app-quote-dialog',
  standalone: true,
  imports: [CommonModule, MatFormFieldModule, MatInputModule, MatButtonModule, FormsModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Quote Price</h2>
    <mat-dialog-content>
      <p>Enter price quote (₦) for Request {{ data.reqId }}:</p>
      <mat-form-field appearance="outline" style="width: 100%; margin-top: 8px;">
        <mat-label>Price (₦)</mat-label>
        <input matInput type="number" [(ngModel)]="price" autofocus>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="dialogRef.close()">Cancel</button>
      <button mat-flat-button color="primary" [disabled]="!price" (click)="dialogRef.close(price)">Submit Quote</button>
    </mat-dialog-actions>
  `
})
export class QuoteDialogComponent {
  price: number | null = null;
  constructor(
    public dialogRef: MatDialogRef<QuoteDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { reqId: string }
  ) {}
}

import { ServiceRequestBaseService } from '../../services/service-request.base.service';
import { Monogram, Purchase, HomepageSettings, AppCategory, ServiceRequest } from '../../models/types';
import { PricePipe } from '../../pipes/price.pipe';
import { environment } from '../../../environments/environment';
import { Subscription } from 'rxjs';
import JSZip from 'jszip';
import { readSheet } from 'read-excel-file/browser';
import * as XLSX from 'xlsx';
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
  id?: string;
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
    MatSnackBarModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCheckboxModule,
    MatSlideToggleModule,
    MatChipsModule,
    MatIconModule,
    MatAutocompleteModule,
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
                      <mat-select name="category" [ngModel]="uploadSelectedCategoryName()" (ngModelChange)="onUploadCategoryChange($event)" required>
                        <mat-option *ngFor="let cat of dbCategories()" [value]="cat.name">{{ cat.name }}</mat-option>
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
                        <input matInput type="number" name="stitchCount" ngModel [placeholder]="getPlaceholder('stitchCount', 'e.g. 45000')">
                      </mat-form-field>
                      <mat-form-field appearance="outline" class="half-width">
                        <mat-label>Color Count</mat-label>
                        <input matInput type="number" name="colorCount" ngModel [placeholder]="getPlaceholder('colorCount', 'e.g. 3')">
                      </mat-form-field>
                    </div>
                    
                    <div class="dynamic-dimensions-container">
                      <mat-form-field appearance="outline" class="full-width" [floatLabel]="'always'">
                        <mat-label>Product Dimension Keys (e.g. neck, flap, pocket)</mat-label>
                        <mat-chip-grid #uploadDimGrid aria-label="Product dimension keys">
                          <mat-chip-row *ngFor="let key of uploadDimensionKeys()" (removed)="removeUploadDimensionKey(key)">
                            {{key}}
                            <button matChipRemove [attr.aria-label]="'remove ' + key" class="chip-remove-btn">
                              <span aria-hidden="true">&times;</span>
                            </button>
                          </mat-chip-row>
                          <input placeholder="Add product dimension key..."
                                 [matChipInputFor]="uploadDimGrid"
                                 [matChipInputSeparatorKeyCodes]="separatorKeysCodes"
                                 [matChipInputAddOnBlur]="addOnBlur"
                                 (matChipInputTokenEnd)="addUploadDimensionKey($event)">
                        </mat-chip-grid>
                        <mat-hint>Keywords for Optimal Size fields. Inherited from category but can be customized.</mat-hint>
                      </mat-form-field>

                      <div class="row-fields" style="flex-wrap: wrap;" *ngIf="uploadDimensionKeys().length > 0">
                        <mat-form-field appearance="outline" class="half-width" *ngFor="let key of uploadDimensionKeys()">
                          <mat-label>{{ key | titlecase }} Size</mat-label>
                          <input matInput [value]="uploadDimensions()[key] || ''" (input)="updateUploadDimension(key, $any($event.target).value)" [placeholder]="getDimPlaceholder(key)">
                        </mat-form-field>
                      </div>
                    </div>
                    
                    <div style="margin: 16px 0;">
                      <mat-slide-toggle name="allowPhysicalEmbroidery" ngModel color="primary">
                        Allow Physical Embroidery for this Design
                      </mat-slide-toggle>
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
                      <mat-label>Tags (Searchable Keywords)</mat-label>
                      <mat-chip-grid #keywordTagGrid aria-label="Tag selection">
                        <mat-chip-row *ngFor="let tag of monogramTags()" (removed)="removeKeywordTag(tag)">
                          {{tag}}
                          <button matChipRemove [attr.aria-label]="'remove ' + tag" class="chip-remove-btn">
                            <span aria-hidden="true">&times;</span>
                          </button>
                        </mat-chip-row>
                        <input placeholder="Add tag (Enter to add)..."
                               #tagInput
                               [matChipInputFor]="keywordTagGrid"
                               [matChipInputSeparatorKeyCodes]="separatorKeysCodes"
                               [matChipInputAddOnBlur]="addOnBlur"
                               (matChipInputTokenEnd)="addKeywordTag($event)"
                               [matAutocomplete]="auto"
                               (input)="tagSearchText.set($any($event.target).value)">
                        <mat-autocomplete #auto="matAutocomplete" (optionSelected)="selectedAutocompleteTag($event, tagInput)">
                          <mat-option *ngFor="let tag of filteredAvailableTags()" [value]="tag">
                            {{tag}}
                          </mat-option>
                        </mat-autocomplete>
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
                      <strong>Auto-Stamp Diagonal Watermark (Disabled)</strong>
                    </mat-checkbox>
                    <p class="checkbox-hint text-muted">
                      Watermarking is currently disabled for preview files.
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
            <h2 class="section-title">Product Catalog Inventory ({{ filteredInventory().length }} items)</h2>
            
            <div class="inventory-filters" style="display: flex; gap: 16px; margin-bottom: 20px; align-items: baseline;">
              <mat-form-field appearance="outline" style="flex: 1;">
                <mat-label>Search Inventory</mat-label>
                <input matInput [ngModel]="inventorySearchQuery()" (ngModelChange)="inventorySearchQuery.set($event)" placeholder="Search by name or tags">
                <mat-icon matSuffix>search</mat-icon>
              </mat-form-field>

              <mat-form-field appearance="outline" style="min-width: 200px;">
                <mat-label>Category</mat-label>
                <mat-select [ngModel]="inventorySelectedCategory()" (ngModelChange)="inventorySelectedCategory.set($event)">
                  <mat-option value="All">All Categories</mat-option>
                  <mat-option *ngFor="let cat of dbCategories()" [value]="cat.name">{{ cat.name }}</mat-option>
                </mat-select>
              </mat-form-field>
              
              <button mat-stroked-button color="primary" style="height: 56px;" (click)="exportCatalogToExcel()">
                <lucide-icon name="download" class="btn-icon"></lucide-icon>
                <span>Export to Excel</span>
              </button>
            </div>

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
                  <tr *ngFor="let mono of filteredInventory()">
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
                      <span class="mono-id-text">Order: {{ purchase.orderId || ('ORD-LEGACY-' + purchase.id.substring(0, 5).toUpperCase()) }}</span>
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
        </mat-tab>        <!-- TAB 6: MANAGE CATEGORIES -->
        <mat-tab label="Manage Categories">
          <div class="tab-content categories-tab">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
              <h2 class="section-title" style="margin: 0;">Manage Categories</h2>
              <button mat-flat-button color="primary" (click)="openAddCategoryDialog()">
                <lucide-icon name="plus" class="btn-icon"></lucide-icon> Add New Category
              </button>
            </div>
            
            <div class="table-container glass-panel">
              <table class="inventory-table">
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Phys. Emb.</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngIf="dbCategories().length === 0">
                    <td colspan="5" style="text-align: center; padding: 24px;" class="text-muted">No categories found.</td>
                  </tr>
                  <tr *ngFor="let cat of dbCategories()">
                    <td>
                      <img [src]="cat.imageUrl" class="table-thumbnail">
                    </td>
                    <td><strong>{{ cat.name }}</strong></td>
                    <td><span class="text-muted">{{ cat.description }}</span></td>
                    <td>
                      <span class="status-badge" [class.ready]="cat.allowPhysicalEmbroidery" [class.error]="!cat.allowPhysicalEmbroidery">
                        {{ cat.allowPhysicalEmbroidery ? 'Yes' : 'No' }}
                      </span>
                    </td>
                    <td>
                      <div class="actions">
                        <button mat-icon-button color="primary" (click)="openViewCategoryDialog(cat)" matTooltip="View / Edit">
                          <lucide-icon name="edit-2" class="btn-icon"></lucide-icon>
                        </button>
                        <button mat-icon-button color="warn" (click)="onDeleteCategory(cat.id)" [disabled]="isDeletingCategory() === cat.id" class="delete-btn">
                          <lucide-icon name="trash-2" class="btn-icon"></lucide-icon>
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>

        <!-- TAB 5: SERVICE REQUESTS -->
        <mat-tab label="Service Requests">
          <div class="tab-content orders-tab">
            <h2 class="section-title">Manage Custom Design & Embroidery Requests</h2>
            
            <div class="orders-table-container glass-panel">
              <table class="orders-table">
                <thead>
                  <tr>
                    <th>Request ID / Type</th>
                    <th>Customer Email</th>
                    <th>Details</th>
                    <th>Status / Price</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let req of serviceRequests()">
                    <td class="col-item">
                      <strong>{{ req.type === 'custom_design' ? 'Custom Design' : 'Physical Embroidery' }}</strong><br>
                      <span class="mono-id-text">ID: {{ req.id }}</span>
                    </td>
                    <td class="col-email">
                      <a [href]="'mailto:' + req.userEmail">{{ req.userEmail }}</a>
                      <div *ngIf="req.customerPhone" style="margin-top: 4px; font-size: 0.85rem; display: flex; align-items: center; gap: 4px;">
                        <lucide-icon name="phone" [size]="14"></lucide-icon>
                        <a [href]="'tel:' + req.customerPhone" style="color: inherit; text-decoration: none;">{{ req.customerPhone }}</a>
                      </div>
      <div class="gap"></div>
                      <span style="font-size: 0.8rem; color: #888">{{ formatDate(req.createdAt) | date:'mediumDate' }}</span>
                    </td>
                    <td class="col-date" style="max-width: 300px; white-space: normal;">
                      <div *ngIf="req.type === 'custom_design'">
                        {{ req.designDescription }}
                        <div *ngIf="req.referenceImages && req.referenceImages.length > 0" style="margin-top: 8px;">
                          <strong>Reference Files:</strong>
                          <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 4px;">
                            <a *ngFor="let file of req.referenceImages; let i = index" [href]="file" target="_blank" style="display: inline-flex; align-items: center; gap: 6px; color: var(--gold-metallic-primary); text-decoration: none; font-weight: 500;">
                              <lucide-icon name="download" [size]="14"></lucide-icon>
                              <span>Download File {{ i + 1 }}</span>
                            </a>
                          </div>
                        </div>
                      </div>
                      <div *ngIf="req.type === 'physical_embroidery'">
                        <strong>{{ req.monogramName }}</strong>
                        <div class="gap"></div>
                        <span>
                        {{ req.fabricDetails }}
                        </span>
                      </div>
                    </td>
                    <td class="col-status">
                      <span class="status-badge" [class.paid]="req.status === 'completed' || req.status === 'paid'">
                        <span>{{ req.status | uppercase }}</span>
                      </span>
                      <div *ngIf="req.adminQuotedPrice" style="margin-top: 4px; font-weight: bold; font-size: 0.95rem;">
                        {{ req.adminQuotedPrice | appPrice }}
                      </div>
                    </td>
                    <td class="col-actions">
                      <div class="actions-row" style="flex-wrap: wrap; gap: 8px;">
                        
                        <!-- Actions based on status -->
                        <button *ngIf="req.status === 'pending_review'" mat-flat-button (click)="quotePrice(req)" class="approve-btn small-btn">
                          <span>Quote Price</span>
                        </button>

                        <button *ngIf="req.status === 'priced'" mat-flat-button color="accent" (click)="markServicePaid(req)" class="small-btn">
                          <span>Mark Paid</span>
                        </button>
                        
                        <div *ngIf="req.status === 'paid' && req.type === 'custom_design'" style="display: flex; flex-direction: column; gap: 8px;">
                           <input type="file" #finalFileInput style="display: none" (change)="uploadFinalDesign($event, req)">
                           <button mat-flat-button color="primary" class="small-btn" (click)="finalFileInput.click()">
                             <span>Upload Final Design</span>
                           </button>
                        </div>

                        <button *ngIf="req.status === 'paid' && req.type === 'physical_embroidery'" mat-flat-button color="primary" class="small-btn" (click)="markServiceCompleted(req)">
                          <span>Mark Completed</span>
                        </button>
                        
                      </div>
                    </td>
                  </tr>
                  <tr *ngIf="serviceRequests().length === 0">
                    <td colspan="5" class="empty-table-row">No service requests found.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </mat-tab>
      </mat-tab-group>
    </div>

    <!-- Category Dialog Template -->
    <ng-template #categoryDialogTemplate>
      <div class="admin-panel glass-panel category-dialog-panel" style="margin: 0; padding: 32px; max-width: 900px; width: 100vw; max-height: 90vh; overflow-y: auto;">
        <h3 class="panel-subtitle">
          <lucide-icon [name]="isViewingCategory() ? 'info' : (editingCategoryId() ? 'edit' : 'plus')" class="btn-icon" style="vertical-align: middle; margin-right: 8px;"></lucide-icon>
          {{ isViewingCategory() ? 'Category Details' : (editingCategoryId() ? 'Edit Category' : 'Add New Category') }}
        </h3>
        <form #catForm="ngForm" (ngSubmit)="onAddCategory(catForm)" class="category-form">
          <div *ngIf="catError()" class="error-banner">{{ catError() }}</div>
          <div *ngIf="catSuccess()" class="success-banner">{{ catSuccess() }}</div>

          <fieldset [disabled]="isViewingCategory()" style="border: none; padding: 0; margin: 0;">
            <div class="field-group-panel">
              <mat-form-field appearance="outline" class="full-width" style="margin-bottom: 8px;" [floatLabel]="'always'">
                <mat-label>Category Name</mat-label>
                <input matInput name="name" [ngModel]="editingCategoryData().name" required>
              </mat-form-field>
              
              <mat-form-field appearance="outline" class="full-width" style="margin-bottom: 0px;" [floatLabel]="'always'">
                <mat-label>Description</mat-label>
                <input matInput name="description" [ngModel]="editingCategoryData().description" required>
              </mat-form-field>
            </div>

            <!-- Hybrid Image Input -->
            <div class="hybrid-image-input glass-panel" style="margin-bottom: 24px; padding: 16px; border-radius: 8px;">
              <label class="field-label" style="display: block; margin-bottom: 12px;">Category Image</label>
              
              <div class="file-dropzone glass-panel" [class.selected]="categoryImageFile() || categoryImagePreviewUrl()" style="margin-bottom: 16px;" [class.disabled]="isViewingCategory()">
                <img *ngIf="categoryImagePreviewUrl()" [src]="categoryImagePreviewUrl()" class="preview-thumbnail-img" style="max-height: 120px;">
                <lucide-icon *ngIf="!categoryImagePreviewUrl()" name="image" class="dropzone-icon"></lucide-icon>
                
                <div class="dropzone-text" *ngIf="!isViewingCategory()">
                  <p class="text-muted" *ngIf="!categoryImageFile() && !categoryImagePreviewUrl()">Click to upload image (Max 5MB)</p>
                  <p class="filename" *ngIf="categoryImageFile()">{{ categoryImageFile()?.name }}</p>
                </div>
                <button *ngIf="!isViewingCategory()" mat-stroked-button type="button" (click)="catImageInput.click()" class="file-select-btn">
                  {{ categoryImageFile() || categoryImagePreviewUrl() ? 'Change File' : 'Select File' }}
                </button>
                <input 
                  #catImageInput 
                  type="file" 
                  (change)="onCategoryFileSelected($event)" 
                  style="display: none;" 
                  accept="image/png, image/jpeg, image/webp"
                  [disabled]="isViewingCategory()">
              </div>

              <div *ngIf="!isViewingCategory()" style="display: flex; align-items: center; gap: 16px; margin-bottom: 8px;">
                <hr style="flex: 1; border-color: rgba(255,255,255,0.1);">
                <span class="text-muted" style="font-size: 0.8rem;">OR PROVIDE DIRECT URL</span>
                <hr style="flex: 1; border-color: rgba(255,255,255,0.1);">
              </div>

              <mat-form-field appearance="outline" class="full-width" style="margin-bottom: 0;" [floatLabel]="'always'">
                <mat-label>Image URL (Fallback)</mat-label>
                <input matInput name="imageUrl" [ngModel]="editingCategoryData().imageUrl" placeholder="/assets/images/... or https://..." [required]="!categoryImageFile() && !categoryImagePreviewUrl()">
              </mat-form-field>
            </div>
            
            <div class="field-group-panel">
              <h4 class="group-title">Features</h4>
              <div style="display: flex; align-items: center; gap: 12px; padding: 8px 0;">
                <mat-slide-toggle name="allowPhysicalEmbroidery" [ngModel]="editingCategoryData().allowPhysicalEmbroidery" color="primary">
                  Allow Physical Embroidery for this Category
                </mat-slide-toggle>
              </div>
            </div>

            <div class="field-group-panel">
              <h4 class="group-title">Stitch & Color Defaults</h4>
              <div class="row-fields">
                <mat-form-field appearance="outline" class="half-width" [floatLabel]="'always'">
                  <mat-label>Default Stitch Count</mat-label>
                  <input matInput type="number" name="stitchCount" [ngModel]="editingCategoryData().stitchCount" placeholder="e.g. 45000">
                </mat-form-field>
                
                <mat-form-field appearance="outline" class="half-width" [floatLabel]="'always'">
                  <mat-label>Default Color Count</mat-label>
                  <input matInput type="number" name="colorCount" [ngModel]="editingCategoryData().colorCount" placeholder="e.g. 3">
                </mat-form-field>
              </div>
            </div>

            <div class="field-group-panel">
              <h4 class="group-title">Dimensional Setup</h4>
              <mat-form-field appearance="outline" class="full-width" [floatLabel]="'always'">
                <mat-label>Dimension Keys (e.g. neck, flap, pocket)</mat-label>
                <mat-chip-grid #catDimGrid aria-label="Dimension keys">
                  <mat-chip-row *ngFor="let key of catDimensionKeys()" (removed)="!isViewingCategory() ? removeCatDimensionKey(key) : null">
                    {{key}}
                    <button *ngIf="!isViewingCategory()" matChipRemove [attr.aria-label]="'remove ' + key" class="chip-remove-btn">
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </mat-chip-row>
                  <input placeholder="Add dimension key..."
                         *ngIf="!isViewingCategory()"
                         [matChipInputFor]="catDimGrid"
                         [matChipInputSeparatorKeyCodes]="separatorKeysCodes"
                         [matChipInputAddOnBlur]="addOnBlur"
                         (matChipInputTokenEnd)="addCatDimensionKey($event)"
                         [disabled]="isViewingCategory()">
                </mat-chip-grid>
                <mat-hint *ngIf="!isViewingCategory()">Press Enter to add keywords for Optimal Size fields (if empty, defaults to 'general').</mat-hint>
              </mat-form-field>

              <div class="row-fields" *ngIf="catDimensionKeys().length > 0" style="flex-wrap: wrap; margin-top: 16px;">
                <h4 style="width: 100%; margin-bottom: 8px; margin-top: 0;" class="text-muted">Default Optimal Sizes</h4>
                <mat-form-field appearance="outline" class="half-width" *ngFor="let key of catDimensionKeys()" [floatLabel]="'always'">
                  <mat-label>{{ key | titlecase }} Default Size</mat-label>
                  <input matInput [value]="catDefaultDimensions()[key] || ''" (input)="updateCatDefaultDimension(key, $any($event.target).value)" [placeholder]="'e.g. 10x10 for ' + key">
                </mat-form-field>
              </div>
            </div>
          </fieldset>

          <div style="display: flex; gap: 12px; margin-top: 24px;">
            <button 
              mat-stroked-button 
              type="button" 
              (click)="cancelEditCategory(catForm)"
              class="submit-btn" style="flex: 1;">
              Close
            </button>
            
            <button *ngIf="isViewingCategory()"
              mat-flat-button 
              color="primary"
              type="button" 
              (click)="switchToEditCategory()" 
              class="submit-btn" style="flex: 2;">
              <lucide-icon name="edit-2" class="btn-icon"></lucide-icon>
              <span>Edit Category</span>
            </button>
            
            <button *ngIf="!isViewingCategory()"
              mat-flat-button 
              color="primary"
              type="submit" 
              [disabled]="catForm.invalid || isAddingCategory()" 
              class="submit-btn" style="flex: 2;">
              <lucide-icon [name]="editingCategoryId() ? 'save' : 'plus'" class="btn-icon"></lucide-icon>
              <span>{{ isAddingCategory() ? 'Saving...' : (editingCategoryId() ? 'Save Changes' : 'Add Category') }}</span>
            </button>
          </div>
        </form>
      </div>
    </ng-template>
  `,
  styleUrl: './admin-dashboard.component.scss'
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  @ViewChild('categoryDialogTemplate') categoryDialogTemplate!: TemplateRef<any>;

  private readonly monogramService = inject(MonogramBaseService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly purchaseService = inject(PurchaseBaseService);
  private readonly categoryService = inject(CategoryBaseService);
  private readonly requestService = inject(ServiceRequestBaseService);
  private readonly watermarkService = inject(WatermarkService);

  currentUser: any = null;
  readonly activeTabIndex = signal<number>(0);
  readonly autoWatermark = false;

  readonly monograms = signal<Monogram[]>([]);
  readonly purchases = signal<Purchase[]>([]);
  readonly serviceRequests = signal<ServiceRequest[]>([]);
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
  readonly settingsError = signal<string>('');

  // Inventory Filters
  readonly inventorySearchQuery = signal<string>('');
  readonly inventorySelectedCategory = signal<string>('All');
  readonly filteredInventory = computed(() => {
    let filtered = this.monograms();
    const query = this.inventorySearchQuery().toLowerCase().trim();
    if (query) {
      filtered = filtered.filter(m => 
        m.name.toLowerCase().includes(query) || 
        (m.tags && m.tags.some(t => t.toLowerCase().includes(query)))
      );
    }
    const cat = this.inventorySelectedCategory();
    if (cat && cat !== 'All') {
      const lowerCat = cat.toLowerCase();
      filtered = filtered.filter(m => m.category?.toLowerCase() === lowerCat);
    }
    return filtered;
  });

  // Categories Tab
  readonly dbCategories = signal<AppCategory[]>([]);
  readonly isAddingCategory = signal<boolean>(false);
  readonly isDeletingCategory = signal<string | null>(null);
  readonly catSuccess = signal<string>('');
  readonly catError = signal<string>('');
  readonly editingCategoryId = signal<string | null>(null);
  readonly isViewingCategory = signal<boolean>(false);
  readonly editingCategoryData = signal<Partial<AppCategory>>({});
  
  readonly categoryImageFile = signal<File | null>(null);
  readonly categoryImagePreviewUrl = signal<string | null>(null);
  readonly catDimensionKeys = signal<string[]>([]);
  readonly catDefaultDimensions = signal<Record<string, string>>({});

  // Edit Mode & Chip state
  readonly editingMonogramId = signal<string | null>(null);
  readonly selectedTags = signal<string[]>([]);
  readonly selectedFabrics = signal<string[]>([]);
  readonly monogramTags = signal<string[]>([]);
  
  readonly tagSearchText = signal<string>('');
  
  readonly allAvailableTags = computed(() => {
    const set = new Set<string>();
    this.monograms().forEach(m => {
      if (m.tags) {
        m.tags.forEach(t => set.add(t));
      }
    });
    return Array.from(set).sort();
  });

  readonly filteredAvailableTags = computed(() => {
    const search = this.tagSearchText().toLowerCase().trim();
    if (!search) return this.allAvailableTags();
    return this.allAvailableTags().filter(t => t.toLowerCase().includes(search));
  });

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

  // Dynamic Product Dimensions
  readonly uploadSelectedCategoryName = signal<string | null>(null);
  readonly uploadDimensionKeys = signal<string[]>(['general']);
  readonly uploadDimensions = signal<Record<string, string>>({});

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
        error: (err) => {
        console.error('Failed to load purchases:', err);
      }
    }));

    // 3. Subscribe to service requests
    this.subs.push(
      this.requestService.getAllRequests().subscribe({
        next: (requests) => this.serviceRequests.set(requests || []),
        error: (err) => console.error('Failed to load service requests:', err)
      })
    );

    // 4. Subscribe to homepage settings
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

    this.subs.push(this.categoryService.getCategories().subscribe({
      next: (list) => {
        this.dbCategories.set(list);
      },
      error: (err) => {
        console.error('Failed to load categories:', err);
      }
    }));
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
    const data = [
      [
        'id', 'code', 'name', 'category', 'price', 'description', 'preview_image',
        'dimensions', 'stitch_count', 'stitch_density', 'fabrics', 'tags',
        'formats', 'color_count', 'hoop_size'
      ],
      [
        '', 'PF_023', 'Royal Pocket Front', 'Borders', '7500',
        'Grouped embroidery files for pocket and front placement.',
        'PF_023.png', 'neck: 10x10, flap: 5x5', '', 'Standard',
        'Agbada, Senator/Kaftan, Shirts', 'Pocket/Cuff, Hand',
        'DST, PES', '', 'Varies by included file'
      ]
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Bulk Import');
    XLSX.writeFile(workbook, 'monogram-bulk-import-template.xlsx');
  }

  exportCatalogToExcel(): void {
    const headers = [
      'id', 'code', 'name', 'category', 'price', 'description', 'preview_image',
      'dimensions', 'stitch_count', 'stitch_density', 'fabrics', 'tags',
      'formats', 'color_count', 'hoop_size'
    ];
    
    const rows = [headers];
    
    this.filteredInventory().forEach(m => {
      let dimensionsStr = '';
      if (m.dimensions && typeof m.dimensions === 'object') {
        dimensionsStr = Object.entries(m.dimensions).map(([k, v]) => `${k}: ${v}`).join(', ');
      } else if (m.dimensions) {
        try {
          const parsed = JSON.parse(m.dimensions as any);
          dimensionsStr = Object.entries(parsed).map(([k, v]) => `${k}: ${v}`).join(', ');
        } catch {
          dimensionsStr = String(m.dimensions);
        }
      }
      
      rows.push([
        m.id || '',
        m.productCode || '',
        m.name || '',
        m.category || '',
        (m.price || 0).toString(),
        m.description || '',
        '', // Image updates skipped for bulk export unless they want to manually link a new file
        dimensionsStr,
        (m.stitchCount || '').toString(),
        m.stitchDensity || '',
        (m.optimalFabric || []).join(', '),
        (m.tags || []).join(', '),
        (m.availableFormats || []).join(', '),
        (m.colorCount || '').toString(),
        m.hoopSize || ''
      ]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Catalog Export');
    XLSX.writeFile(workbook, 'catalog-export.xlsx');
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
        if (row.id) {
          this.updateBulkRowStatus(row.code || row.id, 'ready', 'Updating...');
          let watermarkedImageFile = undefined;
          if (row.previewImageFile) {
            watermarkedImageFile = await this.getWatermarkedBulkPreview(row, watermarkedPreviewCache);
          }
          let originalUploadFile = undefined;
          if (row.designFiles && row.designFiles.length > 0) {
            originalUploadFile = await this.createOriginalUploadFile(row.designFiles, row.name);
          }
          await this.monogramService.updateMonogram(row.id, this.toBulkMonogramMetadata(row), originalUploadFile, watermarkedImageFile);
          this.updateBulkRowStatus(row.code || row.id, 'uploaded', 'Updated');
        } else {
          this.updateBulkRowStatus(row.code, 'ready', 'Uploading...');
          const watermarkedImageFile = await this.getWatermarkedBulkPreview(row, watermarkedPreviewCache);
          const originalUploadFile = await this.createOriginalUploadFile(row.designFiles, row.name);
          await this.monogramService.uploadMonogram(this.toBulkMonogramMetadata(row), originalUploadFile, watermarkedImageFile);
          this.updateBulkRowStatus(row.code, 'uploaded', 'Published');
        }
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

    const watermarkedFile = row.previewImageFile!;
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
    const id = String(this.pickBulkValue(metadata, ['id', 'monogramId', 'monogram_id']) || '').trim();
    
    const designFiles = code ? (designFilesByCode.get(code) || []) : [];
    const previewImageName = String(this.pickBulkValue(metadata, ['previewImage', 'preview_image', 'image', 'thumbnail']) || '').trim();
    const previewImageFile = previewImageName ? previewFilesByName.get(previewImageName.toLowerCase()) : undefined;
    const availableFormats = this.splitBulkList(this.pickBulkValue(metadata, ['formats', 'availableFormats', 'available_formats']));
    const detectedFormats = this.detectFormatsFromFiles(designFiles);
    const price = this.toOptionalNumber(this.pickBulkValue(metadata, ['price', 'amount'])) ?? 0;
    
    // If id is not explicitly provided in the file, we can check if code exists to mark as duplicate
    const existingMonogramId = id ? id : (code ? existingProductCodes.get(code) : undefined);
    
    const errors = [
      !code && !id ? 'Missing product code or ID.' : '',
      (!id && !designFiles.length) ? 'No matching embroidery files for new product.' : '',
      (!id && !previewImageName) ? 'Missing preview_image for new product.' : '',
      (!id && previewImageName && !previewImageFile) ? `Missing preview image file "${previewImageName}".` : '',
      price <= 0 ? 'Price must be greater than 0.' : ''
    ].filter(Boolean);

    // Parse dimensions
    const dimsStr = this.toOptionalString(this.pickBulkValue(metadata, ['dimensions', 'size', 'optimalSize', 'optimal_size']));
    let parsedDims: any = dimsStr;
    if (dimsStr && dimsStr.includes(':')) {
      const dimObj: Record<string, string> = {};
      dimsStr.split(',').forEach(pair => {
        const parts = pair.split(':');
        if (parts.length >= 2) {
          dimObj[parts[0].trim()] = parts.slice(1).join(':').trim();
        }
      });
      if (Object.keys(dimObj).length > 0) {
        parsedDims = dimObj;
      }
    }

    return {
      id,
      code: code || id, // Fallback to id for table display
      name: String(this.pickBulkValue(metadata, ['name', 'title', 'productName', 'product_name']) || code || 'Unnamed Product'),
      category: String(this.pickBulkValue(metadata, ['category', 'type']) || 'Alphabets'),
      price,
      description: String(this.pickBulkValue(metadata, ['description', 'desc', 'details']) || `Machine embroidery files for ${code}.`),
      dimensions: parsedDims,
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
      status: errors.length ? 'error' : (id ? 'ready' : (existingMonogramId ? 'duplicate' : 'ready')),
      message: errors.length ? errors.join(' ') : (id ? 'Ready to update' : (existingMonogramId ? `Duplicate: already exists as ${existingMonogramId}. Skipped by default.` : ''))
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

  private updateBulkRowStatus(identifier: string, status: BulkImportRow['status'], message: string): void {
    this.bulkImportRows.update(rows => rows.map(row => (row.code === identifier || row.id === identifier) ? { ...row, status, message } : row));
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

  onUploadCategoryChange(catName: string): void {
    this.uploadSelectedCategoryName.set(catName);
    const cat = this.dbCategories().find(c => c.name === catName);
    if (cat && cat.dimensionKeys && cat.dimensionKeys.length > 0) {
      this.uploadDimensionKeys.set(cat.dimensionKeys);
    } else {
      this.uploadDimensionKeys.set(['general']);
    }
    // Initialize uploadDimensions if needed, we can leave it empty and let inputs handle it
  }

  addUploadDimensionKey(event: MatChipInputEvent): void {
    const value = (event.value || '').trim().toLowerCase();
    if (value && !this.uploadDimensionKeys().includes(value)) {
      this.uploadDimensionKeys.update(keys => [...keys, value]);
    }
    event.chipInput!.clear();
  }

  removeUploadDimensionKey(key: string): void {
    this.uploadDimensionKeys.update(keys => keys.filter(k => k !== key));
    const currentDims = { ...this.uploadDimensions() };
    if (currentDims[key]) {
      delete currentDims[key];
      this.uploadDimensions.set(currentDims);
    }
  }

  updateUploadDimension(key: string, value: string): void {
    this.uploadDimensions.update(dims => ({
      ...dims,
      [key]: value
    }));
  }

  getPlaceholder(field: 'stitchCount'|'colorCount', fallback: string): string {
    const catName = this.uploadSelectedCategoryName();
    if (catName) {
      const cat = this.dbCategories().find(c => c.name === catName);
      if (cat && cat[field]) return `Category Default: ${cat[field]}`;
    }
    return fallback;
  }

  getDimPlaceholder(key: string): string {
    const catName = this.uploadSelectedCategoryName();
    if (catName) {
      const cat = this.dbCategories().find(c => c.name === catName);
      if (cat && cat.defaultDimensions && cat.defaultDimensions[key]) {
        return `Category Default: ${cat.defaultDimensions[key]}`;
      }
    }
    return `e.g. 10x10 for ${key}`;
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

  addKeywordTag(event: MatChipInputEvent): void {
    const value = (event.value || '').trim();
    if (value) {
      this.monogramTags.update(tags => [...tags, value]);
    }
    event.chipInput!.clear();
    this.tagSearchText.set('');
  }

  selectedAutocompleteTag(event: MatAutocompleteSelectedEvent, input: HTMLInputElement): void {
    const value = event.option.viewValue;
    if (value) {
      this.monogramTags.update(tags => [...tags, value]);
    }
    input.value = '';
    this.tagSearchText.set('');
  }

  removeKeywordTag(tag: string): void {
    this.monogramTags.update(tags => tags.filter(t => t !== tag));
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
    this.monogramTags.set(mono.tags || []);
    this.selectedFabrics.set(mono.optimalFabric || []);
    this.selectedFormats.set(mono.availableFormats || []);

    form.resetForm({
      name: mono.name,
      price: mono.price,
      category: mono.category,
      description: mono.description,
      stitchCount: mono.stitchCount,
      stitchDensity: mono.stitchDensity,
      colorCount: mono.colorCount,
      hoopSize: mono.hoopSize,
      allowPhysicalEmbroidery: mono.allowPhysicalEmbroidery || false
    });

    this.onUploadCategoryChange(mono.category);
    
    // Parse dimensions
    let dims: Record<string, string> = {};
    if (mono.dimensions && typeof mono.dimensions === 'object') {
      dims = mono.dimensions;
    } else if (mono.dimensions) {
      try { dims = JSON.parse(mono.dimensions as any); } catch (e) {}
    }
    
    // Set keys to whatever exists in dimensions + category fallback
    const cat = this.dbCategories().find(c => c.name === mono.category);
    let keys = new Set<string>();
    if (cat && cat.dimensionKeys) {
      cat.dimensionKeys.forEach(k => keys.add(k));
    }
    Object.keys(dims).forEach(k => keys.add(k));
    
    if (keys.size > 0) {
      this.uploadDimensionKeys.set(Array.from(keys));
    } else {
      this.uploadDimensionKeys.set(['general']);
    }

    this.uploadDimensions.set(dims);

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
    this.monogramTags.set([]);
    this.selectedFabrics.set([]);
    this.selectedFormats.set([]);
    this.originalFiles.set([]);
    this.previewFile.set(null);
    this.imagePreviewUrl.set(null);
    this.uploadSelectedCategoryName.set(null);
    this.uploadDimensionKeys.set(['general']);
    this.uploadDimensions.set({});
    form.resetForm();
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
        dimensions: this.uploadDimensions(),
        stitchDensity: formValue.stitchDensity,
        optimalFabric: this.selectedFabrics(),
        colorCount: formValue.colorCount ? Number(formValue.colorCount) : undefined,
        hoopSize: formValue.hoopSize,
        tags: this.monogramTags(),
        availableFormats: this.selectedFormats(),
        allowPhysicalEmbroidery: formValue.allowPhysicalEmbroidery || false
      };

      if (isEdit) {
        // Update existing
        const replacementImageFile = cleanImage
          ? cleanImage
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
        const watermarkedImageFile = cleanImage!;
        const originalUploadFile = await this.createOriginalUploadFile(cleanFiles, formValue.name);
        await this.monogramService.uploadMonogram(metadata, originalUploadFile, watermarkedImageFile);
        this.uploadSuccess.set(`Successfully published "${formValue.name}" to the monogram store!`);
      }

      // 3. Reset state
      this.editingMonogramId.set(null);
      this.selectedTags.set([]);
      this.monogramTags.set([]);
      this.selectedFabrics.set([]);
      this.selectedFormats.set([]);
      this.originalFiles.set([]);
      this.previewFile.set(null);
      this.imagePreviewUrl.set(null);
      this.uploadDimensions.set({});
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

  async deleteOrder(id: string) {
    if (confirm('Are you sure you want to delete this order record? This cannot be undone.')) {
      this.purchaseService.deletePurchase(id).then(() => {
        alert('Order deleted successfully.');
        this.purchases.update(orders => orders.filter(o => o.id !== id));
      }).catch(err => {
        console.error(err);
        alert('Failed to delete order.');
      });
    }
  }

  // --- SERVICE REQUEST ACTIONS ---

  async quotePrice(req: ServiceRequest) {
    const dialogRef = this.dialog.open(QuoteDialogComponent, {
      width: '400px',
      data: { reqId: req.id }
    });

    dialogRef.afterClosed().subscribe(async (price) => {
      if (!price) return;
      try {
        await this.requestService.updateRequest(req.id, { 
          status: 'priced', 
          adminQuotedPrice: Number(price) 
        });
        // Update local state
        this.serviceRequests.update(list => list.map(r => r.id === req.id ? { ...r, status: 'priced', adminQuotedPrice: Number(price) } : r));
        
        // Redirect to WhatsApp
        if (req.customerPhone) {
          const cleanPhone = req.customerPhone.replace(/[^0-9]/g, '');
          const message = encodeURIComponent(`Hello! Your quote for request ${req.id} is ready. The price is ₦${price}. Please check your dashboard for more details.`);
          window.open(`https://wa.me/${cleanPhone}?text=${message}`, '_blank');
        } else {
          this.snackBar.open('Quote saved successfully!', 'Close', { duration: 3000 });
        }
      } catch(e: any) {
        console.error(e);
        this.snackBar.open('Failed to quote price: ' + e.message, 'Close', { duration: 3000 });
      }
    });
  }

  async markServicePaid(req: ServiceRequest) {
    if (!confirm('Mark this service request as paid?')) return;
    try {
      await this.requestService.updateRequest(req.id, { status: 'paid' });
      this.serviceRequests.update(list => list.map(r => r.id === req.id ? { ...r, status: 'paid' } : r));
      
      if (req.customerPhone) {
        const cleanPhone = req.customerPhone.replace(/[^0-9]/g, '');
        const message = encodeURIComponent(`Hello! Your payment is confirmed. We are starting work on your request (ID: ${req.id}) right away!`);
        window.open(`https://wa.me/${cleanPhone}?text=${message}`, '_blank');
      } else {
        this.snackBar.open('Request marked as paid.', 'Close', { duration: 3000 });
      }
    } catch (err) {
      console.error(err);
      this.snackBar.open('Failed to update status.', 'Close', { duration: 3000 });
    }
  }

  async markServiceCompleted(req: ServiceRequest) {
    if (!confirm('Mark this physical embroidery request as completed?')) return;
    try {
      await this.requestService.updateRequest(req.id, { status: 'completed' });
      this.serviceRequests.update(list => list.map(r => r.id === req.id ? { ...r, status: 'completed' } : r));
      
      if (req.customerPhone) {
        const cleanPhone = req.customerPhone.replace(/[^0-9]/g, '');
        const message = encodeURIComponent(`Hello! Your physical embroidery (ID: ${req.id}) is fully completed and ready for pickup/shipping!`);
        window.open(`https://wa.me/${cleanPhone}?text=${message}`, '_blank');
      } else {
        this.snackBar.open('Request marked as completed.', 'Close', { duration: 3000 });
      }
    } catch (err) {
      console.error(err);
      this.snackBar.open('Failed to update status.', 'Close', { duration: 3000 });
    }
  }

  async uploadFinalDesign(event: any, req: ServiceRequest) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      this.snackBar.open('Uploading final design. Please wait...', '', { duration: 2000 });
      const url = await this.requestService.uploadFinalFile(file, req.id);
      await this.requestService.updateRequest(req.id, { status: 'completed', finalDesignFileUrl: url });
      this.serviceRequests.update(list => list.map(r => r.id === req.id ? { ...r, status: 'completed', finalDesignFileUrl: url } : r));
      
      if (req.customerPhone) {
        const cleanPhone = req.customerPhone.replace(/[^0-9]/g, '');
        const message = encodeURIComponent(`Hello! Your custom design for request (ID: ${req.id}) is completely finished! You can now log into your dashboard and download the files.`);
        window.open(`https://wa.me/${cleanPhone}?text=${message}`, '_blank');
      } else {
        this.snackBar.open('Final design uploaded and request marked as completed!', 'Close', { duration: 3000 });
      }
    } catch (err) {
      console.error(err);
      this.snackBar.open('Failed to upload final design.', 'Close', { duration: 3000 });
    }
  }

  downloadServiceFile(url: string) {
    window.open(url, '_blank');
  }

  formatDate(date: any): any {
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

  // --- Category Management ---
  onCategoryFileSelected(event: any): void {
    const files = event.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.size > 5 * 1024 * 1024) {
        this.catError.set('Image must be less than 5MB');
        return;
      }
      this.categoryImageFile.set(file);
      this.categoryImagePreviewUrl.set(URL.createObjectURL(file));
      this.catError.set('');
    }
  }

  private _populateCategoryForm(cat: AppCategory, form: any): void {
    this.editingCategoryId.set(cat.id);
    this.categoryImageFile.set(null);
    this.categoryImagePreviewUrl.set(cat.imageUrl);
    this.catDimensionKeys.set([...(cat.dimensionKeys || [])]);
    this.catDefaultDimensions.set({ ...(cat.defaultDimensions || {}) });
    
    this.editingCategoryData.set(cat);
  }

  openAddCategoryDialog(): void {
    this.editingCategoryId.set(null);
    this.isViewingCategory.set(false);
    this.editingCategoryData.set({});
    this.categoryImageFile.set(null);
    this.categoryImagePreviewUrl.set(null);
    this.catDimensionKeys.set([]);
    this.catDefaultDimensions.set({});
    
    this.dialog.open(this.categoryDialogTemplate, {
      width: '900px',
      panelClass: ['tab-content', 'categories-tab'],
      maxWidth: '95vw',
      disableClose: true
    });
  }

  openViewCategoryDialog(cat: AppCategory): void {
    this.isViewingCategory.set(true);
    this.editingCategoryId.set(cat.id); // Set ID so we know which one it is
    this.dialog.open(this.categoryDialogTemplate, {
      width: '900px',
      panelClass: ['tab-content', 'categories-tab'],
      maxWidth: '95vw'
    });
    // Form is passed as undefined here because we just want to bind the signal values for view, 
    // but the template form will bind shortly after. We can just rely on the signals for view.
    this._populateCategoryForm(cat, null);
  }

  editCategory(cat: AppCategory): void {
    this.isViewingCategory.set(false);
    this.dialog.open(this.categoryDialogTemplate, {
      width: '900px',
      maxWidth: '95vw',
      disableClose: true
    });
    this._populateCategoryForm(cat, null);
  }

  switchToEditCategory(): void {
    this.isViewingCategory.set(false);
  }

  cancelEditCategory(form: any): void {
    this.editingCategoryId.set(null);
    this.isViewingCategory.set(false);
    this.categoryImageFile.set(null);
    this.categoryImagePreviewUrl.set(null);
    this.catDimensionKeys.set([]);
    this.catDefaultDimensions.set({});
    this.editingCategoryData.set({});
    if (form) form.resetForm();
    this.dialog.closeAll();
  }

  addCatDimensionKey(event: MatChipInputEvent): void {
    const value = (event.value || '').trim().toLowerCase();
    if (value && !this.catDimensionKeys().includes(value)) {
      this.catDimensionKeys.update(keys => [...keys, value]);
    }
    event.chipInput!.clear();
  }

  removeCatDimensionKey(key: string): void {
    this.catDimensionKeys.update(keys => keys.filter(k => k !== key));
    
    // Also remove from default dimensions
    const currentDefaults = { ...this.catDefaultDimensions() };
    if (currentDefaults[key]) {
      delete currentDefaults[key];
      this.catDefaultDimensions.set(currentDefaults);
    }
  }

  updateCatDefaultDimension(key: string, value: string): void {
    this.catDefaultDimensions.update(defaults => ({
      ...defaults,
      [key]: value
    }));
  }

  async onAddCategory(form: any) {
    // Determine if form is invalid
    if (!form.value.name || !form.value.description) return;
    if (!this.categoryImageFile() && !this.categoryImagePreviewUrl() && !form.value.imageUrl) return;

    this.isAddingCategory.set(true);
    this.catError.set('');
    this.catSuccess.set('');

    const lowerName = form.value.name.toLowerCase().trim();
    
    // Check for duplicate names (ignoring case)
    const isDuplicate = this.dbCategories().some(c => 
      c.name.toLowerCase().trim() === lowerName && c.id !== this.editingCategoryId()
    );

    if (isDuplicate) {
      this.catError.set('A category with this name already exists!');
      this.isAddingCategory.set(false);
      return;
    }

    try {
      let finalImageUrl = form.value.imageUrl;
      
      // If there's a new file, we must upload it first using categoryService (it uploads to Supabase Storage)
      if (this.categoryImageFile()) {
        const file = this.categoryImageFile()!;
        const uploadedUrl = await this.categoryService.uploadCategoryImage(file);
        finalImageUrl = uploadedUrl;
      } else if (this.categoryImagePreviewUrl() && !finalImageUrl) {
        finalImageUrl = this.categoryImagePreviewUrl();
      }

      if (this.editingCategoryId()) {
        const catId = this.editingCategoryId()!;
        const existingCat = this.dbCategories().find(c => c.id === catId);
        
        await this.categoryService.updateCategory(catId, {
          name: form.value.name,
          description: form.value.description,
          imageUrl: finalImageUrl,
          allowPhysicalEmbroidery: form.value.allowPhysicalEmbroidery || false,
          stitchCount: form.value.stitchCount || null,
          colorCount: form.value.colorCount || null,
          dimensionKeys: this.catDimensionKeys(),
          defaultDimensions: this.catDefaultDimensions()
        });

        // If the name changed, we need to bulk update monograms!
        if (existingCat && existingCat.name !== form.value.name) {
          await this.monogramService.updateMonogramsCategory(existingCat.name, form.value.name);
          this.catSuccess.set('Category updated & all products migrated!');
        } else {
          this.catSuccess.set('Category updated successfully!');
        }
      } else {
        await this.categoryService.addCategory({
          name: form.value.name,
          description: form.value.description,
          imageUrl: finalImageUrl,
          allowPhysicalEmbroidery: form.value.allowPhysicalEmbroidery || false,
          stitchCount: form.value.stitchCount || null,
          colorCount: form.value.colorCount || null,
          dimensionKeys: this.catDimensionKeys(),
          defaultDimensions: this.catDefaultDimensions()
        });
        this.catSuccess.set('Category added successfully!');
      }

      this.cancelEditCategory(form);
    } catch (e: any) {
      this.catError.set('Failed to save category: ' + e.message);
    } finally {
      this.isAddingCategory.set(false);
      setTimeout(() => this.catSuccess.set(''), 3000);
    }
  }

  async onDeleteCategory(id: string) {
    if (!confirm('Are you sure you want to delete this category? (Products under this category will NOT be deleted, but they may be orphaned)')) return;
    this.isDeletingCategory.set(id);
    this.catError.set('');
    try {
      await this.categoryService.deleteCategory(id);
    } catch (e: any) {
      this.catError.set('Failed to delete category: ' + e.message);
    } finally {
      this.isDeletingCategory.set(null);
    }
  }
}
