# 0008 · License the project under GPL-2.0-or-later

- Date: 2026-12-14
- Status: accepted

## Context

The repository started with an MIT license. extensions.gnome.org requires extensions to be distributed under terms compatible with GNOME Shell's GPL-2.0-or-later. A permissive MIT notice is compatible with the GPL, but the combined distribution of an extension and GPL-licensed GNOME Shell modules is governed by the GPL. The source files already carry `SPDX-License-Identifier: GPL-2.0-or-later`, and the existing README and contribution guide describe that license.

## Decision

Use GPL-2.0-or-later for the project and keep the original copyright holder, Milan Gurung. The full GPL-2.0 text is in `LICENSE`, with a standard "or later" notice and copyright line at the top.

## Consequences

- EGO distribution terms are unambiguous and compatible with GNOME Shell.
- Redistributions and derivative works must preserve the license and provide source under the GPL.
- The former MIT permission no longer applies to the project as distributed from this repository.
