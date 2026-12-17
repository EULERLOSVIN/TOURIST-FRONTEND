import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { Location, CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TouristPlaceService } from '../../services/tourist-place.service';
import { PublicityService } from '../../../admin/services/publicity.service';
import { TouristPlaceDetailsDto, AddCommentRequestDto } from '../../models/tourist-place.model';
import { BusinessDetailsDto } from '../../../admin/models/publicity.model';

interface NearbyBusiness {
  id: number;
  name: string;
  category: string;
  locationText: string;
  shortDescription: string;
  imageUrl: string;
  whatsappNumber: string;
  linkGoogleMaps: string | null;
}

@Component({
  selector: 'app-detail.page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './detail.page.html',
  styleUrl: './detail.page.scss',
})
export class DetailPage implements OnInit {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly touristPlaceService = inject(TouristPlaceService);
  private readonly publicityService = inject(PublicityService);
  private readonly cdr = inject(ChangeDetectorRef);

  destinoSeleccionado: TouristPlaceDetailsDto | null = null;

  nuevoComentario: AddCommentRequestDto = {
    idPlace: 0,
    nameUser: '',
    qualification: 5,
    comment: ''
  };

  enviandoComentario: boolean = false;
  cargandoNegocios: boolean = false;
  negociosCercanos: NearbyBusiness[] = [];

  constructor() {
    const navigation = this.router.getCurrentNavigation();
    this.destinoSeleccionado = navigation?.extras.state?.['data'] ?? null;
  }

  ngOnInit(): void {
    if (!this.destinoSeleccionado) {
      this.destinoSeleccionado = history.state?.['data'] ?? null;
    }

    if (this.destinoSeleccionado) {
      this.nuevoComentario.idPlace = this.destinoSeleccionado.idPlace;
      this.cargarNegociosPorAtractivo(this.destinoSeleccionado.idPlace);
    } else {
      console.warn('No se recibieron datos de navegación. Redireccionando...');
      this.router.navigate(['/']);
    }
  }

  private mapearNegociosCercanos(items: BusinessDetailsDto[]): NearbyBusiness[] {
    return items.map((b) => {
      const address = (b.address || 'Tingo María').trim();
      const rawMap = (b.linkGoogleMaps || '').trim();
      const query = encodeURIComponent(`${b.name}, ${address}, Tingo María`);

      return {
        id: b.idBusiness,
        name: b.name,
        category: b.categoryName || 'Comercio Aliado',
        locationText: address,
        shortDescription: b.shortDescription || 'Comercio aliado recomendado cerca de este atractivo.',
        imageUrl: (b.imageUrl || '').trim() || 'img/selva3.png',
        whatsappNumber: (b.whatsappNumber || '').replace(/^\+?51\s*/, '').trim(),
        linkGoogleMaps: rawMap !== '' ? rawMap : `https://www.google.com/maps/search/?api=1&query=${query}`
      };
    });
  }

  cargarNegociosPorAtractivo(idPlace: number): void {
    if (!idPlace || idPlace <= 0) return;

    this.cargandoNegocios = true;
    this.publicityService.getActiveBusinessesByPlace(idPlace).subscribe({
      next: (res) => {
        const items = (res as { data?: BusinessDetailsDto[]; value?: BusinessDetailsDto[] })?.data
          ?? (res as { value?: BusinessDetailsDto[] })?.value
          ?? [];

        if (res.isSuccess && Array.isArray(items)) {
          this.negociosCercanos = this.mapearNegociosCercanos(items);
        } else {
          this.negociosCercanos = [];
        }
        this.cargandoNegocios = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar negocios vinculados al atractivo:', err);
        this.negociosCercanos = [];
        this.cargandoNegocios = false;
        this.cdr.detectChanges();
      }
    });
  }

  regresar(): void {
    this.location.back();
  }

  irAResenas(elemento: HTMLElement): void {
    elemento.scrollIntoView({ behavior: 'smooth' });
  }

  setCalificacion(estrellas: number): void {
    this.nuevoComentario.qualification = estrellas;
  }

  enviarOpinion(): void {
    if (!this.nuevoComentario.comment || !this.nuevoComentario.comment.trim()) {
      alert('Por favor, escribe un comentario antes de enviar.');
      return;
    }

    this.enviandoComentario = true;

    this.touristPlaceService.addPlaceComment(this.nuevoComentario).subscribe({
      next: (res) => {
        if (res.isSuccess) {
          this.destinoSeleccionado?.comments.unshift({
            idComment: Date.now(),
            nameUser: this.nuevoComentario.nameUser.trim() || 'Turista Anónimo',
            qualification: this.nuevoComentario.qualification,
            commentText: this.nuevoComentario.comment
          });

          this.nuevoComentario.nameUser = '';
          this.nuevoComentario.comment = '';
          this.nuevoComentario.qualification = 5;
        } else {
          alert(`Error al registrar opinión: ${res.errorMessage}`);
        }
        this.enviandoComentario = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error crítico al conectar con el servidor .NET:', err);
        this.enviandoComentario = false;
        this.cdr.detectChanges();
      }
    });
  }

  contactarSponsor(whatsappNumber: string, negocioNombre: string): void {
    const cleanDigits = (whatsappNumber || '').replace(/\D/g, '');
    const phone = cleanDigits.startsWith('51') ? cleanDigits : `51${cleanDigits}`;
    const lugar = this.destinoSeleccionado?.name || 'Tingo María';
    const mensaje = encodeURIComponent(`Hola, vi la publicidad de su negocio "${negocioNombre}" en TingoGo cerca de ${lugar} y deseo consultar sobre sus servicios.`);
    window.open(`https://wa.me/${phone}?text=${mensaje}`, '_blank');
  }
}