-- RPC Enterprises: run once on an existing database (Hostinger phpMyAdmin or mysql CLI).
-- Updates the washing machine prices and sets the Jet pump service to 800. You can also change any of these in Admin > Services instead.
-- Reference rates taken from a competitor's Kalyan price page (NoBroker); check they match what you charge before running.

UPDATE services SET price=250,  price_note=NULL                 WHERE title='Washing Machine Repair';
UPDATE services SET price=800,  price_note=NULL                 WHERE title='Split AC Deep Cleaning (Jet Pump)';
UPDATE services SET price=1575, price_note='Starting price'     WHERE title='Washing Machine PCB Repair';
UPDATE services SET price=958,  price_note=NULL                 WHERE title='Washing Machine Drum Cleaning';
UPDATE services SET price=359,  price_note=NULL                 WHERE title='Washing Machine Installation';
UPDATE services SET price=359,  price_note=NULL                 WHERE title='Washing Machine Uninstallation';
UPDATE services SET price=199,  price_note='Check-up charge'    WHERE title='Washing Machine Maintenance';
