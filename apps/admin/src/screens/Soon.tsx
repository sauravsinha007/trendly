import { Link } from 'react-router';
import type { Section } from '../sections';

/** Stands in for a page in the menu that is not built yet. */
export function SoonScreen({ section }: { section: Section }) {
  return (
    <>
      <h1>{section.name}</h1>
      <div className="card">
        <h2>This page is not built yet</h2>
        <p>What you will be able to do here: {section.soon}</p>
        <Link to="/products">Go to Products</Link>
      </div>
    </>
  );
}
