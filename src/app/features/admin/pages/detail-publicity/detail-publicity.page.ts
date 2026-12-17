import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { PublicityService } from '../../services/publicity.service';
import { BusinessDetailsDto } from '../../models/publicity.model';

@Component({
  selector: 'app-detail-publicity-page',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './detail-publicity.page.html',
  styleUrls: ['./detail-publicity.page.scss']
})
export class DetailPublicityPage implements OnInit {
  isLoading: boolean = true;
  errorMessage: string = '';
  business: BusinessDetailsDto | null = null;

  private stateBusinessFallback: BusinessDetailsDto | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly publicityService: PublicityService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef
  ) {
    const navState = this.router.getCurrentNavigation()?.extras?.state as { business?: BusinessDetailsDto } | undefined;
    const histState = (typeof window !== 'undefined' ? window.history.state : null) as { business?: BusinessDetailsDto } | null;
    this.stateBusinessFallback = navState?.business ?? histState?.business ?? null;
  }

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));
    if (!idParam || Number.isNaN(idParam) || idParam <= 0) {
      this.errorMessage = 'Identificador de patrocinador no válido.';
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    this.cargarDetalle(idParam);
  }

  private extractData<T>(res: unknown): T | undefined {
    const r = res as { data?: T; value?: T };
    return r?.data !== undefined ? r.data : r?.value;
  }

  private cargarDetalle(idBusiness: number): void {
    if (this.stateBusinessFallback && Number(this.stateBusinessFallback.idBusiness) === idBusiness) {
      this.business = this.stateBusinessFallback;
      this.isLoading = false;
      this.cdr.detectChanges();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    this.publicityService
      .getPagedBusinesses({
        searchTerm: '',
        idBusinessCategory: null,
        state: null,
        pageNumber: 1,
        pageSize: 100
      })
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          if (res.isSuccess) {
            const paged = this.extractData<{ items?: BusinessDetailsDto[] }>(res);
            const encontrado = paged?.items?.find(b => Number(b.idBusiness) === idBusiness) ?? null;
            if (encontrado) {
              this.business = encontrado;
            } else {
              this.errorMessage = 'No se encontró el patrocinador solicitado.';
            }
          } else {
            this.errorMessage = 'No se pudo cargar la ficha del patrocinador.';
          }
          this.cdr.detectChanges();
        },
        error: () => {
          this.isLoading = false;
          this.errorMessage = 'Error de conexión al consultar los detalles del patrocinador.';
          this.cdr.detectChanges();
        }
      });
  }

  get isGlobalScope(): boolean {
    return !this.business?.linkedPlaceIds || this.business.linkedPlaceIds.length === 0;
  }

  get scopeLabel(): string {
    if (this.business?.linkedPlaceNames && this.business.linkedPlaceNames.length > 0) {
      return `Específico por Atractivo (${this.business.linkedPlaceNames.length})`;
    }
    return 'Visibilidad Global (Todo el directorio)';
  }

  get isCampaignExpired(): boolean {
    const rawEnd = (this.business?.endDate || '').substring(0, 10);
    if (!rawEnd) return false;
    const today = new Date().toISOString().split('T')[0];
    return rawEnd < today;
  }

  formatDate(rawDate?: string | null): string {
    if (!rawDate) return 'No definida';
    return rawDate.substring(0, 10);
  }

  getWhatsAppLink(phone?: string | null): string {
    const cleanDigits = (phone || '').replace(/\D/g, '');
    const withCountryCode = cleanDigits.length === 9 ? `51${cleanDigits}` : cleanDigits;
    return `https://wa.me/${withCountryCode}`;
  }

  goToEdit(): void {
    if (!this.business) return;
    this.router.navigate(['/admin/publicity/edit', this.business.idBusiness], {
      state: { business: this.business }
    });
  }

  goBack(): void {
    this.router.navigate(['/admin/publicity']);
  }
}