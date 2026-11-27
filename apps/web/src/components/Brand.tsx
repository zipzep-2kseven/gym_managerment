import { Link } from 'react-router-dom';
import { APP_NAME } from '@multi-gym/shared';

const [brandHead, brandTail] = APP_NAME.split('-');

export function Brand() {
  return (
    <Link className="site-brand" to="/" aria-label={APP_NAME}>
      {brandHead}-<span>{brandTail}</span>
    </Link>
  );
}
