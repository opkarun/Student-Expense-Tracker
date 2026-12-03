import logo from '../assets/logo.svg';
import mark from '../favicon.svg';

export const images = [
  {id:'logo',src:logo,alt:'SpendSmart logo'},
  {id:'mark',src:mark,alt:'SpendSmart app icon'}
];

export function loadImage({src}) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = () => reject(new Error('Could not load an image.'));
    img.src = src;
  });
}
