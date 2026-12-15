# FBX axis and unit conversion

`FBXAxisSystem` reads `GlobalSettings/Properties70` axis metadata and constructs one root-space conversion shared by geometry, models, skeletons, bind matrices, cameras, lights and animation tracks.

`UpAxis`, `FrontAxis`, `CoordAxis` and their signs are converted to FaoxomJS's right-X, up-Y canonical basis. FBX's conventional negative front sign is handled without introducing an unnecessary reflection. `UnitScaleFactor` is interpreted as centimeters per file unit and converted to configurable target units, meters by default.

Applying conversion once at the imported root preserves local pivots, pre/post rotations, geometric transforms and skin relationships. Conversion metadata, determinant and scale are retained in `root.userData.fbxAxisSystem`. Invalid definitions with repeated axes are rejected.
