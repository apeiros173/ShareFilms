'use strict';

document.addEventListener('DOMContentLoaded', () => {

    // =====================================
    // CONFIGURACIÓN
    // =====================================

    const SEARCH_DELAY = 250;

    const seriesContainer = document.getElementById('series');
    const searchInput = document.getElementById('search');
    const noResults = document.getElementById('no-results');

    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modalBody');
    const closeModalBtn = document.getElementById('closeModal');

    // Los datos vienen de series.js
    const seriesData = window.SERIES;

    if (!Array.isArray(seriesData)) {
        console.error('No se pudo cargar SERIES. Revisa series.js.');
        return;
    }

    if (!seriesContainer || !modal || !modalBody) {
        console.error('Faltan elementos HTML necesarios para Share Series.');
        return;
    }

    // =====================================
    // ÍNDICE DE SERIES
    // =====================================

    const seriesById = new Map();

    seriesData.forEach((serie, index) => {
        serie._index = index;
        seriesById.set(String(serie.id), serie);
    });

    // =====================================
    // BUSCADOR
    // =====================================

    const fuse = typeof Fuse !== 'undefined'
        ? new Fuse(seriesData, {
            keys: [
                'title',
                'year',
                'genres',
                'episodes.name'
            ],
            threshold: 0.3,
            ignoreLocation: true
        })
        : null;

    let searchTimer = null;

    // =====================================
    // CREAR ELEMENTOS
    // =====================================

    function createElement(tag, className, text = '') {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== '') {
            element.textContent = text;
        }

        return element;
    }

    // =====================================
    // GESTIÓN DE URL
    // =====================================

    function updateURL(serie = null, episode = null, method = 'push') {

        const url = new URL(window.location.href);

        if (serie) {

            url.searchParams.set('id', serie.id);

            if (episode !== null && episode !== undefined) {
                url.searchParams.set('ep', episode.n);
            } else {
                url.searchParams.delete('ep');
            }

        } else {

            url.searchParams.delete('id');
            url.searchParams.delete('ep');

        }

        const state = serie
            ? {
                shareSeries: true,
                serieId: String(serie.id),
                episodeNumber: episode !== null && episode !== undefined
                    ? String(episode.n)
                    : null
            }
            : null;

        if (method === 'replace') {
            history.replaceState(state, '', url);
        } else {
            history.pushState(state, '', url);
        }
    }

    // =====================================
    // CREAR TARJETAS
    // =====================================

    function createCard(serie) {

        const card = createElement('article', 'series-card');

        const button = createElement('button', 'series-card-button');

        button.type = 'button';
        button.dataset.id = serie.id;

        button.setAttribute(
            'aria-label',
            `Ver información de ${serie.title}`
        );

        // Imagen de portada
        const image = document.createElement('img');

        image.src = serie.image || serie.post || '';
        image.alt = serie.title;
        image.loading = 'lazy';
        image.decoding = 'async';

        image.onerror = () => {

            image.onerror = null;

            if (
                serie.post &&
                image.src !== new URL(serie.post, document.baseURI).href
            ) {
                image.src = serie.post;
            } else {
                image.remove();
            }
        };

        // Título
        const title = createElement(
            'h3',
            '',
            serie.title
        );

        // Año
        const year = createElement(
            'p',
            'series-year',
            serie.year ? String(serie.year) : 'Año no disponible'
        );

        // Géneros
        const genres = createElement(
            'p',
            'series-genres',
            Array.isArray(serie.genres)
                ? serie.genres.join(' • ')
                : ''
        );

        button.append(
            image,
            title,
            year,
            genres
        );

        card.appendChild(button);

        return card;
    }

    // =====================================
    // MOSTRAR SERIES
    // =====================================

    function renderSeries(list) {

        const fragment = document.createDocumentFragment();

        list.forEach(serie => {
            fragment.appendChild(createCard(serie));
        });

        seriesContainer.replaceChildren(fragment);

        if (noResults) {
            noResults.hidden = list.length !== 0;
        }
    }

    // =====================================
    // REPRODUCIR EPISODIO
    // =====================================

    function playEpisode(serie, episode, updateHistory = true) {

        if (!episode || !episode.drive) return;

        // Actualizar dirección del navegador
        if (updateHistory) {
            updateURL(serie, episode, 'push');
        }

        const mediaContainer = modalBody.querySelector('.modal-media');

        if (!mediaContainer) return;

        // Crear reproductor
        const player = document.createElement('iframe');

        player.className = 'modal-iframe';
        player.src = episode.drive;
        player.title = `Reproduciendo: ${episode.name || serie.title}`;
        player.allow = 'autoplay; encrypted-media; picture-in-picture';
        player.allowFullscreen = true;
        player.referrerPolicy = 'strict-origin-when-cross-origin';

        // Botón para regresar a la información
        const backButton = createElement(
            'button',
            'player-back-button',
            'Volver a la información'
        );

        backButton.type = 'button';

        backButton.addEventListener('click', () => {

            // Eliminar el parámetro del episodio
            updateURL(serie, null, 'replace');

            // Recuperar la portada
            const imageLink = mediaContainer.querySelector('.modal-poster-link');

            const image = mediaContainer.querySelector('.modal-poster');

            if (imageLink) {
                mediaContainer.replaceChildren(imageLink);
            } else if (image) {
                mediaContainer.replaceChildren(image);
            }

        });

        // Mostrar reproductor
        mediaContainer.replaceChildren(
            player,
            backButton
        );
    }

    // =====================================
    // CREAR MODAL Y REPRODUCTOR
    // =====================================

    function openModal(serie, options = {}) {

        const {
            updateHistory = true,
            episodeNumber = null
        } = options;

        // Actualizar URL al abrir una serie
        if (updateHistory) {
            updateURL(serie, null, 'push');
        }

        const fragment = document.createDocumentFragment();

        // Contenedor de imagen y reproductor
        const mediaContainer = createElement(
            'div',
            'modal-media'
        );

        // =================================
        // PORTADA
        // =================================

        const image = document.createElement('img');

        image.src = serie.post || serie.image || '';
        image.alt = serie.title;
        image.className = 'modal-poster';
        image.loading = 'lazy';
        image.decoding = 'async';

        image.onerror = () => {

            image.onerror = null;

            if (
                serie.image &&
                image.src !== new URL(serie.image, document.baseURI).href
            ) {
                image.src = serie.image;
            } else {
                image.remove();
            }
        };

        mediaContainer.appendChild(image);

        // =================================
        // TÍTULO
        // =================================

        const title = createElement(
            'h2',
            'modal-title',
            serie.title
        );

        title.id = 'modalTitle';

        // =================================
        // INFORMACIÓN
        // =================================

        const information = createElement(
            'p',
            'modal-description',
            `Año: ${serie.year || 'No disponible'} | ` +
            `Géneros: ${
                Array.isArray(serie.genres)
                    ? serie.genres.join(', ')
                    : 'No disponibles'
            }`
        );

        fragment.append(
            mediaContainer,
            title,
            information
        );

        // =================================
        // EPISODIOS
        // =================================

        const episodesTitle = createElement(
            'h3',
            'episodes-title',
            'Capítulos'
        );

        fragment.appendChild(episodesTitle);

        const episodesList = createElement(
            'ul',
            'capitulos'
        );

        const episodes = Array.isArray(serie.episodes)
            ? serie.episodes
            : [];

        episodes.forEach(episode => {

            const item = createElement(
                'li',
                'episode-item'
            );

            const episodeName = createElement(
                'span',
                'episode-name',
                `Ep. ${episode.n}: ${episode.name || 'Sin título'}`
            );

            item.appendChild(episodeName);

            // Botón para reproducir
            if (episode.drive) {

                const playButton = createElement(
                    'button',
                    'episode-link',
                    'Ver capítulo'
                );

                playButton.type = 'button';

                playButton.addEventListener('click', () => {

                    playEpisode(serie, episode);

                });

                item.appendChild(playButton);
            }

            episodesList.appendChild(item);

        });

        if (episodes.length === 0) {

            episodesList.appendChild(
                createElement(
                    'li',
                    '',
                    'No hay capítulos disponibles.'
                )
            );
        }

        fragment.appendChild(episodesList);

        // =================================
        // MOSTRAR MODAL
        // =================================

        modalBody.replaceChildren(fragment);

        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');

        document.body.style.overflow = 'hidden';

        closeModalBtn?.focus();

        // =================================
        // REPRODUCCIÓN DIRECTA POR URL
        // =================================

        if (episodeNumber !== null) {

            const episode = episodes.find(
                ep => String(ep.n) === String(episodeNumber)
            );

            if (episode && episode.drive) {
                playEpisode(serie, episode, false);
            } else {
                console.warn(
                    'No se encontró el episodio solicitado:',
                    episodeNumber
                );
            }
        }
    }

    // =====================================
    // CERRAR MODAL
    // =====================================

    function closeModal() {

        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');

        document.body.style.overflow = '';

        modalBody.replaceChildren();

        // Limpiar parámetros de la dirección
        updateURL(null, null, 'replace');
    }

    closeModalBtn?.addEventListener('click', closeModal);

    modal.addEventListener('click', event => {

        if (event.target === modal) {
            closeModal();
        }
    });

    // =====================================
    // DELEGACIÓN DE EVENTOS
    // =====================================

    seriesContainer.addEventListener('click', event => {

        const button = event.target.closest('.series-card-button');

        if (!button) return;

        const serie = seriesById.get(button.dataset.id);

        if (!serie) return;

        openModal(serie);
    });

    // =====================================
    // NAVEGACIÓN DEL NAVEGADOR
    // =====================================

    function restoreFromURL() {

        const params = new URLSearchParams(window.location.search);

        const serieId = params.get('id');
        const episodeNumber = params.get('ep');

        // Si no hay ID, cerrar modal
        if (!serieId) {

            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');

            document.body.style.overflow = '';

            modalBody.replaceChildren();

            return;
        }

        // Buscar serie
        const serie = seriesById.get(serieId);

        if (!serie) {

            console.warn('No se encontró la serie:', serieId);

            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');

            document.body.style.overflow = '';

            modalBody.replaceChildren();

            return;
        }

        // Abrir serie y, si corresponde, episodio
        openModal(serie, {
            updateHistory: false,
            episodeNumber: episodeNumber
        });
    }

    window.addEventListener('popstate', () => {

        restoreFromURL();

    });

    // =====================================
    // BÚSQUEDA
    // =====================================

    function searchSeries() {

        const query = searchInput?.value.trim() || '';

        if (!query) {
            renderSeries(seriesData);
            return;
        }

        let results;

        if (fuse) {

            results = fuse.search(query).map(
                result => result.item
            );

        } else {

            const term = query.toLowerCase();

            results = seriesData.filter(serie => {

                const title = String(serie.title || '').toLowerCase();

                const genres = Array.isArray(serie.genres)
                    ? serie.genres.join(' ').toLowerCase()
                    : '';

                const episodes = Array.isArray(serie.episodes)
                    ? serie.episodes.map(ep => ep.name || '').join(' ').toLowerCase()
                    : '';

                return (
                    title.includes(term) ||
                    genres.includes(term) ||
                    episodes.includes(term)
                );
            });
        }

        renderSeries(results);
    }

    searchInput?.addEventListener('input', () => {

        clearTimeout(searchTimer);

        searchTimer = setTimeout(
            searchSeries,
            SEARCH_DELAY
        );
    });

    // =====================================
    // INICIALIZACIÓN
    // =====================================

    renderSeries(seriesData);

    // Comprobar si la página recibió un enlace compartido
    restoreFromURL();

    console.log('Share Series optimizado.');
    console.log('Series disponibles:', seriesData.length);

});
