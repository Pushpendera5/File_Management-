import React from 'react';
import { Link } from 'react-router-dom';

const Breadcrumb = ({ items }) => {
  return (
    <nav aria-label="breadcrumb">
      <ol className="breadcrumb">
        <li className="breadcrumb-item"><Link to="/">Home</Link></li>
        {items.map((item, index) => {
          if (index === items.length - 1) {
            return (
              <li key={index} className="breadcrumb-item active" aria-current="page">
                {item.label}
              </li>
            );
          }
          return (
            <li key={index} className="breadcrumb-item">
              {item.link ? <Link to={item.link}>{item.label}</Link> : <a href="#">{item.label}</a>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
