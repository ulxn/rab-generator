# RABTOR design direction

## Design Read

Reading this as: kalkulator administrasi publik untuk staf pengelola anggaran, dalam bahasa visual lembar kerja fiskal yang tenang, dengan dial ENERGY 1 / RHYTHM 1 / MOTION 1.

## Identity

- Product: kalkulator RAB perjalanan dinas berdasarkan SBM tahunan.
- Audience: staf administrasi, pengelola anggaran, dan pegawai yang menyiapkan estimasi perjalanan dinas.
- Personality: tertib, jelas, hemat ruang, dan dapat dipercaya tanpa terlihat seperti situs resmi pemerintah.
- Mood: lembar kerja fiskal yang rapi, bukan landing page pemasaran.

## Palette and typography

- Neutral paper background keeps the long form readable and print-friendly.
- Deep green marks actions and totals because it fits the existing identity and gives one deliberate focal accent.
- The native UI font stack avoids a network request and stays legible on office devices with varied operating systems.
- Tabular numerals align financial amounts and make scanning totals easier.

## Layout and components

- The desktop layout keeps inputs beside the live result so users can compare changes without losing context.
- Mobile stacks the form before the result because parameter entry must happen before export.
- A stacked trip picker leads into a plain component list and an itemized ledger. Spacing and rules keep the hierarchy legible.
- Eselon and Gol. IV room controls open on request because most estimates can start with the two common participant fields.
- Participant counts sit directly in the form. Optional Eselon and room Gol. IV controls use plain plus/minus buttons; closing one clears that optional quantity, so hidden values never affect the total.
- Room sharing requires at least two participants in the corresponding grade and an even quantity. Feedback sits below the field.
- Native number steppers and nearby limit messages let users correct a quantity at the field they are editing.
- Major surfaces stay flat. Shadow is reserved for floating layers such as the destination menu, notice, and toast.
- The privacy notice alone uses translucent blur so it stays legible over the page without looking like a second card.
- The official PMK link lives in the footer and legal reference, within reach but outside the calculation path.
- The unframed participant count yields the route heading more space on narrow screens; a route via an airport breaks before the transit note on mobile.
- Corners use small, consistent radii so inputs, panels, and transient overlays retain distinct roles.

## Theme and motion

- The interface stays light because it is a document-like fiscal tool with a print workflow.
- Motion stays at level 1. State changes use native interaction and hover feedback without entrance animation or endless motion.

## Owner-approved asset exception

- The dinosaur favicon and the playful RABTOR footer follow the owner's current brand request.
