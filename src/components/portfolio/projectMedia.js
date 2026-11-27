import { unstable_getImgProps } from 'next/image';

export const GALLERY_IMAGE_SIZES = '(max-width: 1023px) 100vw, 560px';
const preparations = new Map();
const PREPARATION_TIMEOUT = 1200;

export function getProjectVideoPoster(banner) {
  if (!banner || typeof banner === 'string') return banner;
  const { props } = unstable_getImgProps({ src: banner, alt: '', width: 828 });
  // A video accepts one poster URL. Use the bounded 1x candidate.
  return props.srcSet?.split(' ', 1)[0] ?? props.src;
}

export function prepareProjectMedia(project) {
  if (typeof window === 'undefined' || !window.Image.prototype.decode) return Promise.resolve();
  const first = project.media?.[0];
  const src = first?.type === 'image' ? first.url : getProjectVideoPoster(project.banner);
  if (!src) return Promise.resolve();
  const key = typeof src === 'string' ? src : src.src;
  if (preparations.has(key)) return preparations.get(key);

  const preparation = new Promise(resolve => {
    const image = new window.Image();
    if (first?.type === 'image') {
      const { props } = unstable_getImgProps({ src, alt: '', sizes: GALLERY_IMAGE_SIZES });
      image.sizes = props.sizes;
      image.srcset = props.srcSet;
      image.src = props.src;
    } else {
      image.src = key;
    }
    const decoding = image.decode();
    const timer = setTimeout(() => resolve(false), PREPARATION_TIMEOUT);
    const finish = (decoded) => {
      clearTimeout(timer);
      resolve(decoded);
    };
    decoding.then(() => finish(true), () => finish(false));
  }).catch(() => false).then(decoded => {
    if (!decoded && preparations.get(key) === preparation) preparations.delete(key);
  });
  preparations.set(key, preparation);
  if (preparations.size > 3) preparations.delete(preparations.keys().next().value);
  return preparation;
}
