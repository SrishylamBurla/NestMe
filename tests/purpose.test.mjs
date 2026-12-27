import test from 'node:test';
import assert from 'node:assert/strict';
import { purposeReview } from '../src/lib/propertyChecks.js';

test('purpose review distinguishes direct conflicts and location hints', () => {
  const review = title => purposeReview({title, listingType: 'rent'});
  assert.equal(review('Plot FOR   SALE!  ').blocking, true);
  assert.equal(review('Flat for lease').blocking, true);
  assert.equal(review('Apartment for rent'), null);
  assert.equal(review('Plot for sale in Hyderabad').blocking, false);
  assert.equal(review('Not for sale').blocking, false);
  assert.equal(review('For rent or for sale').blocking, false);
  assert.equal(review('Home for sale professionals'), null);
  assert.equal(review('City villa'), null);
});
