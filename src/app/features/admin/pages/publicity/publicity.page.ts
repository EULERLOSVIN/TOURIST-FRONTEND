import {
  Component,
  AfterViewInit,
  ElementRef,
  ViewChild,
  HostListener,
  OnDestroy,
  OnInit,
  ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import * as echarts from 'echarts';
import { PublicityService } from '../../services/publicity.service';
import {
  BusinessCategoryLookupDto,
  BusinessDetailsDto,
  PublicityAnalyticsDto
} from '../../models/publicity.model';

type ConfirmActionType = 'approve' | 'toggle' | 'delete';
type BusinessUiStatus = 'Activo' | 'Suspendido';

@Component({
  selector: 'app-admin-publicity-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './publicity.page.html',
  styleUrls: ['./publicity.page.scss']
})
export class PublicityPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly searchSubject = new Subject<string>();
  private searchSub?: Subscription;

  @ViewChild('businessCategoryChart') chartRef?: ElementRef;
  private chartInstance?: echarts.ECharts;

  isLoading: boolean = false;
  isTableLoading: boolean = false;
  isSaving: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';

  searchTerm: string = '';
  pageNumber: number = 1;
  pageSize: number = 10;
  totalItems: number = 0;
  totalPages: number = 1;

  categories: BusinessCategoryLookupDto[] = [];
  businesses: BusinessDetailsDto[] = [];
  analytics: PublicityAnalyticsDto = {
    totalSponsors: 0,
    activeCampaigns: 0,
    inactiveCampaigns: 0,
    monthlyRevenueActive: 0,
    byCategory: []
  };

  // Modal Categorías (Crear / Editar desde pantalla)
  isCategoryModalOpen: boolean = false;
  categoryNameInput: string = '';
  editingCategoryId: number | null = null;

  // Modal Confirmación (Activar/Suspender, Eliminar)
  isConfirmModalOpen: boolean = false;
  confirmActionType: ConfirmActionType = 'toggle';
  targetBusiness: BusinessDetailsDto | null = null;

  constructor(
    private readonly publicityService: PublicityService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.searchSub = this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => {
        this.pageNumber = 1;
        this.loadBusinesses();
      });

    this.loadInitialData();
  }

  ngAfterViewInit(): void {
    this.initCategoryPieChart();
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
    this.chartInstance?.dispose();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.chartInstance?.resize();
  }

  trackByBusinessId(_: number, item: BusinessDetailsDto): number {
    return item.idBusiness;
  }

  trackByCategoryId(_: number, item: BusinessCategoryLookupDto): number {
    return item.idBusinessCategory;
  }

  private extractData<T>(res: unknown): T | undefined {
    const r = res as { data?: T; value?: T };
    return r?.data !== undefined ? r.data : r?.value;
  }

  private extractError(res: unknown, fallback: string): string {
    const r = res as { message?: string; error?: string; errors?: string[] };
    if (Array.isArray(r?.errors) && r.errors.length > 0) {
      return r.errors.join(', ');
    }
    return r?.error || r?.message || fallback;
  }

  // Navegar a la página dedicada de registro de patrocinador
  goToNewPublicity(): void {
    this.router.navigate(['/admin/publicity/new']);
  }

  // Navegar a la página dedicada de edición de patrocinador
  goToEditPublicity(business: BusinessDetailsDto): void {
    this.router.navigate(['/admin/publicity/edit', business.idBusiness], {
      state: { business }
    });
  }

  // Navegar a la página dedicada de detalle de patrocinador
  goToDetailPublicity(business: BusinessDetailsDto): void {
    this.router.navigate(['/admin/publicity/detail', business.idBusiness], {
      state: { business }
    });
  }

  // Carga inicial consolidada (si ya hay datos en vista, refresca sin ocultar la tabla)
  loadInitialData(silent: boolean = false): void {
    if (!silent && this.businesses.length === 0) {
      this.isLoading = true;
    } else {
      this.isTableLoading = true;
    }
    this.errorMessage = '';

    this.publicityService
      .getInitialData({
        searchTerm: this.searchTerm,
        pageNumber: this.pageNumber,
        pageSize: this.pageSize
      })
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          this.isTableLoading = false;

          const payload = this.extractData<{
            categories?: BusinessCategoryLookupDto[];
            analytics?: PublicityAnalyticsDto;
            businesses?: {
              items?: BusinessDetailsDto[];
              totalItems?: number;
              pageNumber?: number;
              totalPages?: number;
            };
          }>(res);

          if (res.isSuccess && payload) {
            this.categories = payload.categories ?? [];

            if (payload.analytics) {
              this.analytics = {
                totalSponsors: payload.analytics.totalSponsors ?? 0,
                activeCampaigns: payload.analytics.activeCampaigns ?? 0,
                inactiveCampaigns: payload.analytics.inactiveCampaigns ?? 0,
                monthlyRevenueActive: payload.analytics.monthlyRevenueActive ?? 0,
                byCategory: payload.analytics.byCategory ?? []
              };
            }

            if (payload.businesses) {
              this.businesses = payload.businesses.items ?? [];
              this.totalItems = payload.businesses.totalItems ?? this.businesses.length;
              this.pageNumber = payload.businesses.pageNumber ?? 1;
              this.totalPages = payload.businesses.totalPages ?? 1;
            }

            this.cdr.detectChanges();
            this.updateChartData();
          } else {
            this.errorMessage = this.extractError(
              res,
              'No se pudieron cargar los datos iniciales de publicidad.'
            );
            this.cdr.detectChanges();
          }
        },
        error: () => {
          this.isLoading = false;
          this.isTableLoading = false;
          this.errorMessage = 'Error de conexión al cargar los datos iniciales de publicidad.';
          this.cdr.detectChanges();
        }
      });
  }

  onSearchChange(term: string): void {
    this.searchTerm = term;
    this.searchSubject.next(term);
  }

  // Consulta paginada/filtrada sin desmontar la tabla
  loadBusinesses(): void {
    this.isTableLoading = true;
    this.errorMessage = '';

    this.publicityService
      .getPagedBusinesses({
        searchTerm: this.searchTerm,
        idBusinessCategory: null,
        state: null,
        pageNumber: this.pageNumber,
        pageSize: this.pageSize
      })
      .subscribe({
        next: (res) => {
          this.isTableLoading = false;
          const paged = this.extractData<{
            items?: BusinessDetailsDto[];
            totalItems?: number;
            pageNumber?: number;
            totalPages?: number;
          }>(res);

          if (res.isSuccess && paged) {
            this.businesses = paged.items ?? [];
            this.totalItems = paged.totalItems ?? this.businesses.length;
            this.pageNumber = paged.pageNumber ?? this.pageNumber;
            this.totalPages = paged.totalPages ?? 1;
          } else {
            this.errorMessage = this.extractError(
              res,
              'No se pudo cargar el listado de comercios.'
            );
          }
          this.cdr.detectChanges();
        },
        error: () => {
          this.isTableLoading = false;
          this.errorMessage = 'Error de conexión al consultar los negocios patrocinados.';
          this.cdr.detectChanges();
        }
      });
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.pageNumber) return;
    this.pageNumber = page;
    this.loadBusinesses();
  }

  private showToastSuccess(msg: string): void {
    this.successMessage = msg;
    this.errorMessage = '';
    this.cdr.detectChanges();
    setTimeout(() => {
      if (this.successMessage === msg) {
        this.successMessage = '';
        this.cdr.detectChanges();
      }
    }, 3500);
  }

  // --- ESTADO VISUAL EN TABLA ---
  getUiStatus(item: BusinessDetailsDto): BusinessUiStatus {
    return item.state ? 'Activo' : 'Suspendido';
  }

  getScopeLabel(item: BusinessDetailsDto): string {
    if (item.linkedPlaceNames && item.linkedPlaceNames.length > 0) {
      return `Cerca de: ${item.linkedPlaceNames.join(', ')}`;
    }
    return 'Visibilidad Global';
  }

  isGlobalScope(item: BusinessDetailsDto): boolean {
    return !item.linkedPlaceIds || item.linkedPlaceIds.length === 0;
  }

  // --- KPIs (desde analytics consolidado) ---
  get totalSponsors(): number {
    return this.analytics.totalSponsors;
  }

  get monthlyRevenue(): number {
    return this.analytics.monthlyRevenueActive;
  }

  get pendingApprovals(): number {
    return this.analytics.inactiveCampaigns;
  }

  get activeCampaigns(): number {
    return this.analytics.activeCampaigns;
  }

  // --- GESTIÓN DE CATEGORÍAS (CREAR / EDITAR DESDE MODAL) ---
  openCategoryModal(category?: BusinessCategoryLookupDto): void {
    this.errorMessage = '';
    if (category) {
      this.editingCategoryId = category.idBusinessCategory;
      this.categoryNameInput = category.name;
    } else {
      this.editingCategoryId = null;
      this.categoryNameInput = '';
    }
    this.isCategoryModalOpen = true;
  }

  closeCategoryModal(): void {
    this.isCategoryModalOpen = false;
    this.categoryNameInput = '';
    this.editingCategoryId = null;
    this.cdr.detectChanges();
  }

  saveCategory(): void {
    const trimmed = this.categoryNameInput.trim();
    if (!trimmed) return;

    this.isSaving = true;
    this.errorMessage = '';

    if (this.editingCategoryId !== null) {
      this.publicityService
        .updateCategory({
          idBusinessCategory: this.editingCategoryId,
          name: trimmed
        })
        .subscribe({
          next: (res) => {
            this.isSaving = false;
            if (res.isSuccess) {
              this.closeCategoryModal();
              this.loadInitialData(true);
              this.showToastSuccess('Categoría actualizada correctamente.');
            } else {
              this.errorMessage = this.extractError(
                res,
                'No se pudo actualizar la categoría.'
              );
              this.cdr.detectChanges();
            }
          },
          error: () => {
            this.isSaving = false;
            this.errorMessage = 'Error al actualizar la categoría.';
            this.cdr.detectChanges();
          }
        });
    } else {
      this.publicityService.registerCategory({ name: trimmed }).subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res.isSuccess) {
            this.closeCategoryModal();
            this.loadInitialData(true);
            this.showToastSuccess('Categoría registrada correctamente.');
          } else {
            this.errorMessage = this.extractError(
              res,
              'No se pudo registrar la categoría.'
            );
            this.cdr.detectChanges();
          }
        },
        error: () => {
          this.isSaving = false;
          this.errorMessage = 'Error al registrar la categoría.';
          this.cdr.detectChanges();
        }
      });
    }
  }

  // --- ACCIONES MODAL CONFIRMACIÓN (PAUSAR / ELIMINAR) ---
  openConfirmModal(business: BusinessDetailsDto, action: ConfirmActionType): void {
    this.targetBusiness = business;
    this.confirmActionType = action;
    this.isSaving = false;
    this.isConfirmModalOpen = true;
  }

  closeConfirmModal(): void {
    this.isConfirmModalOpen = false;
    this.isSaving = false;
    this.targetBusiness = null;
    this.cdr.detectChanges();
  }

  executeConfirmedAction(): void {
    if (!this.targetBusiness || this.isSaving) return;

    this.isSaving = true;
    this.errorMessage = '';
    const target = this.targetBusiness;
    const id = target.idBusiness;

    if (this.confirmActionType === 'approve' || this.confirmActionType === 'toggle') {
      this.publicityService.toggleBusinessState(id).subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res.isSuccess) {
            const newState = !target.state;
            this.businesses = this.businesses.map(b =>
              b.idBusiness === id ? { ...b, state: newState } : b
            );

            const fee = Number(target.monthlyFee || 0);
            this.analytics = {
              ...this.analytics,
              activeCampaigns: Math.max(0, this.analytics.activeCampaigns + (newState ? 1 : -1)),
              inactiveCampaigns: Math.max(0, this.analytics.inactiveCampaigns + (newState ? -1 : 1)),
              monthlyRevenueActive: Math.max(0, this.analytics.monthlyRevenueActive + (newState ? fee : -fee))
            };

            this.isConfirmModalOpen = false;
            this.targetBusiness = null;
            this.cdr.detectChanges();
            this.showToastSuccess(
              newState ? 'Campaña reactivada correctamente.' : 'Campaña suspendida correctamente.'
            );
          } else {
            this.errorMessage = this.extractError(
              res,
              'No se pudo cambiar el estado.'
            );
            this.cdr.detectChanges();
          }
        },
        error: () => {
          this.isSaving = false;
          this.errorMessage = 'Error al cambiar el estado de la campaña.';
          this.cdr.detectChanges();
        }
      });
    } else if (this.confirmActionType === 'delete') {
      this.publicityService.deleteBusiness(id).subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res.isSuccess) {
            this.businesses = this.businesses.filter(b => b.idBusiness !== id);
            this.totalItems = Math.max(0, this.totalItems - 1);
            this.isConfirmModalOpen = false;
            this.targetBusiness = null;
            this.cdr.detectChanges();
            this.loadInitialData(true);
            this.showToastSuccess('Comercio patrocinado eliminado.');
          } else {
            this.errorMessage = this.extractError(
              res,
              'No se pudo eliminar el registro.'
            );
            this.cdr.detectChanges();
          }
        },
        error: () => {
          this.isSaving = false;
          this.errorMessage = 'Error al eliminar el comercio.';
          this.cdr.detectChanges();
        }
      });
    }
  }

  // --- GRÁFICO ECHARTS ---
  private initCategoryPieChart(): void {
    if (!this.chartRef?.nativeElement || this.chartInstance) return;
    this.chartInstance = echarts.init(this.chartRef.nativeElement);
    this.updateChartData();
  }

  private updateChartData(): void {
    if (!this.chartInstance && this.chartRef?.nativeElement) {
      this.initCategoryPieChart();
    }
    if (!this.chartInstance) return;

    const rawList: Array<Record<string, unknown>> =
      Array.isArray(this.analytics.byCategory) && this.analytics.byCategory.length > 0
        ? (this.analytics.byCategory as unknown as Array<Record<string, unknown>>)
        : this.categories.map(cat => ({
            categoryName: cat.name,
            count: this.businesses.filter(b => b.idBusinessCategory === cat.idBusinessCategory).length
          }));

    const parsedItems = rawList
      .map(item => ({
        name: String(item['categoryName'] ?? item['CategoryName'] ?? item['name'] ?? '').trim(),
        value: Number(item['count'] ?? item['Count'] ?? item['value'] ?? 0)
      }))
      .filter(item => item.name !== '' && !Number.isNaN(item.value) && item.value > 0);

    const option: echarts.EChartsOption = {
      animationDuration: 300,
      tooltip: {
        trigger: 'item',
        formatter: '{a}<br/><b>{b}</b>: {c} comercios ({d}%)'
      },
      legend: {
        bottom: '0%',
        left: 'center',
        itemWidth: 12,
        itemHeight: 12,
        itemGap: 14,
        textStyle: {
          color: '#212529',
          fontWeight: 500,
          fontSize: 12
        },
        formatter: (name: string) => {
          const found = parsedItems.find(x => x.name === name);
          return found ? `${name} (${found.value})` : name;
        }
      },
      color: ['#1b6b3a', '#00b4d8', '#ffb703', '#f72585', '#06d6a0', '#6c757d'],
      series: [
        {
          name: 'Patrocinadores',
          type: 'pie',
          center: ['50%', '43%'],
          radius: ['46%', '70%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2
          },
          label: {
            show: false
          },
          emphasis: {
            scale: true,
            scaleSize: 5,
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
              formatter: '{b}\n{c}'
            }
          },
          data: parsedItems
        }
      ]
    };

    this.chartInstance.setOption(option, { notMerge: true });
    this.chartInstance.resize();
  }


  getWhatsAppLink(phone?: string | null): string {
    const cleanDigits = (phone || '').replace(/\D/g, '');
    const withCountryCode = cleanDigits.length === 9 ? `51${cleanDigits}` : cleanDigits;
    return `https://wa.me/${withCountryCode}`;
  }
}