import { Directive, ElementRef, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { FilesService } from '../services/files.service';

/**
 * Pone en un <img> el contenido de UN archivo guardado, pidiéndolo a
 * GET /api/local-storage/{id}/download con la sesión (un <img src> no puede mandar el token).
 * Las listas solo traen metadatos, así que cada miniatura se pide únicamente cuando se acerca
 * a la pantalla (IntersectionObserver propio: @defer metería su runtime en el bundle inicial).
 * Oculta el <img> hasta tenerlo y libera el objeto URL al destruirse.
 */
@Directive({
  selector: 'img[appFileSrc]',
  host: { '[style.visibility]': 'loaded() ? null : "hidden"' },
})
export class FileSrcDirective implements OnInit, OnDestroy {
  readonly fileId = input.required<string>({ alias: 'appFileSrc' });
  readonly loaded = signal(false);

  private readonly img = inject<ElementRef<HTMLImageElement>>(ElementRef);
  private readonly filesService = inject(FilesService);
  private observer?: IntersectionObserver;
  private sub?: Subscription;
  private objectUrl?: string;

  ngOnInit(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.load();
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        this.observer?.disconnect();
        this.observer = undefined;
        this.load();
      },
      { rootMargin: '200px' },
    );
    this.observer.observe(this.img.nativeElement);
  }

  private load(): void {
    this.sub = this.filesService.download(this.fileId()).subscribe({
      next: (blob) => {
        this.objectUrl = URL.createObjectURL(blob);
        this.img.nativeElement.src = this.objectUrl;
        this.loaded.set(true);
      },
      // Sin miniatura si falla: queda el icono de imagen
      error: () => undefined,
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.sub?.unsubscribe();
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
  }
}
