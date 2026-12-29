# Blacksite in Unreal Engine 5: the body-camera systems

How to build Blacksite's body-camera look and handling as a multiplayer
first-person shooter in Unreal Engine 5, in C++ and Blueprints.

**What this is, and is not.** The Blacksite in this repository runs in a browser
on three.js; there is no Unreal project here. This is a design, with code, for one.
None of it has been compiled by Unreal or run in the editor. What was checked:

- Every C++ block type-checks, under two compilers, against small stand-in headers
  written for the purpose. That catches a wrong type, a missing include or a typo.
  It cannot catch an engine function that behaves differently from its stand-in.
- The deadzone, the spring, the lens projection and the reload plan were run
  against the rules written above them, including at 30 and 240 frames a second.
- The material's HLSL compiles with the two engine helper functions stubbed.
- The engine APIs linked at the end were looked up. The others are from working
  knowledge; [What to confirm first](#what-to-confirm-first) lists the likeliest to
  differ in your version.

The picture half already exists in the browser game: `src/game/render/bodycamLens.ts`
holds the lens, `bodycamLensEffect.ts` the sensor and `faceMosaic.ts` the faces.
The material below uses the same equations, so the two can be compared frame to
frame.

## 1. Folders and classes

```text
Source/Blacksite/
  Blacksite.Build.cs
  Characters/
    BSCharacter                    ACharacter: one full-body mesh, owns the components
  Camera/
    BSBodycamCameraComponent       UCameraComponent: mount, stabiliser, exposure, lens
    BSLensMath.h                   the lens equations, shared with the material
  Weapons/
    BSFreeAimMath.h                pure deadzone and spring maths
    BSFreeAimComponent             UActorComponent: deadzone, sway, inertia, aim replication
    BSReloadComponent              UActorComponent: reload plan, ammunition, dropped magazine
    BSReloadTuning                 UDataAsset: montages and timings per style
    BSDroppedMagazine              AActor: local physics prop
    BSAnimNotify_Magazine          UAnimNotify: magazine out / in
  Combat/
    BSStressComponent              UActorComponent: suppression, 0..1
                                   and UBSStressSubsystem: near misses and blasts
    BSHitReactionComponent         UActorComponent: physical animation, death ragdoll
  Audio/
    BSAcousticsComponent           UActorComponent: enclosure, pressure, hearing loss

Content/Blacksite/
  Characters/   SK_Operator (one mesh, legs included), PHYS_Operator, ABP_Operator
                CR_OperatorBody (Control Rig: spine, hands)
  Weapons/      DA_Reload_<Weapon>, AM_Reload_Calm / _Frantic / _Fumbled, BP_Mag_<Weapon>
  Camera/       M_PP_Bodycam, MI_PP_Bodycam, MPC_Bodycam, CS_Muzzle, CS_Blast
  Audio/
    Attenuation/  ATT_Gunshot, ATT_Footstep, ATT_Impact
    Submixes/     SMX_Master
                    SMX_World      <- FX_HearingLowPass
                      SMX_Weapons, SMX_Foley
                    SMX_ReverbIndoor, SMX_ReverbOutdoor
                    SMX_Head       tinnitus, breathing, heartbeat: never filtered
    Modulation/   CB_World, CB_Head, CBM_Deafened
    Sources/      MS_Gunshot, MS_Footstep, MS_Tinnitus
```

Each component does one job and none includes another's header unless it reads
it. The character only wires them together.

| Component                  | Runs on                | Replicated                                 |
| :------------------------- | :--------------------- | :----------------------------------------- |
| `BSBodycamCameraComponent` | owning client          | nothing                                    |
| `BSFreeAimComponent`       | owning client          | a 16-bit offset, to everyone but the owner |
| `BSStressComponent`        | server                 | one byte, to the owner                     |
| `BSReloadComponent`        | server, predicted      | the reload plan to all; ammo to the owner  |
| `BSHitReactionComponent`   | every client           | nothing; driven by an unreliable multicast |
| `BSAcousticsComponent`     | owning client          | nothing                                    |
| `BSDroppedMagazine`        | each client, by itself | nothing                                    |

`Blacksite.Build.cs` needs `Core`, `CoreUObject`, `Engine`, `InputCore`,
`EnhancedInput`, `PhysicsCore`, `AudioMixer` and `Synthesis`, and
`PublicIncludePaths.Add(ModuleDirectory)` so that the includes below resolve. Enable the
**Audio Modulation**, **Synthesis**, **Control Rig** and **Animation Warping**
plugins.

## 2. Setup, step by step

### 2.1 The true first-person mesh and the camera

1. Use **one** skeletal mesh for the owner and everybody else. No floating arms,
   and do not tick _Owner No See_. What the player sees when they look down is
   what others see.
2. If the head would fill the frame, split it into its own skeletal mesh that
   follows the body with _Set Leader Pose Component_. On that part alone, tick
   _Owner No See_ and _Cast Hidden Shadow_, so the shadow keeps its head.
3. Add a socket `bodycam` under `spine_03`, in front of the sternum, 6–8 cm
   toward the off-hand side and 3 cm clear of the plate carrier. A chest mount
   sees the forearms and receiver from below, and that viewpoint is most of
   what makes the image read as body-camera footage.
4. Project Settings → Rendering → **Near Clip Plane**: 3 cm.

**`CameraComponent` rather than `CineCameraComponent`.** The cine camera sets its
field of view from filmback and focal length and brings a depth-of-field model.
A body camera has a fixed wide lens with everything in focus, and here the field
is computed each frame to feed the lens material, so the plain component is the
one that does not fight you.

The mount must shake with the body, but if the camera simply inherits the socket
the player gets motion sick and loses their aim. The component takes its
**position** from the socket, its **direction** from the control rotation, and
adds back only the quick part of the socket's movement:

```cpp
// File: Camera/BSLensMath.h
#pragma once

#include "CoreMinimal.h"

/** The barrel lens. M_PP_Bodycam repeats SourceScale; keep the two together. */
namespace BSLens
{
	/** Rho2 is the squared distance from the centre of the picture; the corner is 1. */
	inline double SourceScale(double Rho2, double Distortion)
	{
		return (1.0 + Distortion * Rho2) / (1.0 + Distortion);
	}

	/**
	 * The lens crops the sides, so draw the world wider by exactly what puts the
	 * player's own field of view back on the left and right edges.
	 */
	inline float WidenFov(float HorizontalFovDeg, double Aspect, double Distortion)
	{
		const double SideRho2 = (Aspect * Aspect) / (Aspect * Aspect + 1.0);
		const double Half = FMath::Tan(FMath::DegreesToRadians(HorizontalFovDeg * 0.5));
		const double Wide = FMath::Atan(Half / SourceScale(SideRho2, Distortion));
		return static_cast<float>(FMath::RadiansToDegrees(Wide) * 2.0);
	}

	/**
	 * Where a sphere lands on the undistorted picture. X and Y from the top left
	 * and Z the radius, all as fractions (Z of the height); W is depth in cm.
	 * Local is camera space: X forward, Y right, Z up. Zero when it is behind.
	 */
	inline FVector4 ProjectSphere(const FVector& Local, double RadiusCm, float RenderedFovDeg, double Aspect)
	{
		if (Local.X < 20.0)
		{
			return FVector4(0.0, 0.0, 0.0, 0.0);
		}
		const double HalfWide = Local.X * FMath::Tan(FMath::DegreesToRadians(RenderedFovDeg * 0.5));
		const double HalfHigh = HalfWide / Aspect;
		return FVector4(
			0.5 + 0.5 * Local.Y / HalfWide, 0.5 - 0.5 * Local.Z / HalfHigh, 0.5 * RadiusCm / HalfHigh, Local.X);
	}
}
```

```cpp
// File: Camera/BSBodycamCameraComponent.h
#pragma once

#include "CoreMinimal.h"
#include "Camera/CameraComponent.h"
#include "BSBodycamCameraComponent.generated.h"

class UMaterialInterface;
class UMaterialParameterCollection;

/** A camera clipped to the chest: a late iris, a wide lens and a mount that shakes. */
UCLASS(ClassGroup = (Blacksite), meta = (BlueprintSpawnableComponent))
class BLACKSITE_API UBSBodycamCameraComponent : public UCameraComponent
{
	GENERATED_BODY()

public:
	UBSBodycamCameraComponent();

	virtual void GetCameraView(float DeltaTime, FMinimalViewInfo& DesiredView) override;

	/** The field the player chose, in horizontal degrees. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Bodycam")
	float PlayerFov = 95.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Bodycam", meta = (ClampMin = "0", ClampMax = "0.6"))
	float Distortion = 0.42f;

	/** Share of the body's quick movement that reaches the picture. An accessibility setting. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Bodycam", meta = (ClampMin = "0", ClampMax = "1"))
	float MountShake = 0.35f;

	/** The most the mount may turn the picture, whatever the body does. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Bodycam")
	float MaxShakeDegrees = 3.f;

	/** The share of view pitch the anim graph gives the spine: the sum of its weights. */
	UPROPERTY(EditDefaultsOnly, Category = "Bodycam")
	float SpinePitchShare = 0.8f;

	UPROPERTY(EditDefaultsOnly, Category = "Bodycam")
	TObjectPtr<UMaterialInterface> LensMaterial;

	UPROPERTY(EditDefaultsOnly, Category = "Bodycam")
	TObjectPtr<UMaterialParameterCollection> Parameters;

	UPROPERTY(EditDefaultsOnly, Category = "Bodycam")
	FName HeadBone = TEXT("head");

protected:
	virtual void BeginPlay() override;

private:
	/** Hands the material the lens and the faces that belong to the view being drawn. */
	void Publish(const FMinimalViewInfo& View, double Aspect, float Skew) const;

	/** The mount's pose with its quick movement filtered out. */
	FQuat SettledMount = FQuat::Identity;
	bool bMountSettled = false;
	double LastYaw = 0.0;
};
```

```cpp
// File: Camera/BSBodycamCameraComponent.cpp
#include "Camera/BSBodycamCameraComponent.h"

#include "Camera/BSLensMath.h"
#include "Characters/BSCharacter.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialParameterCollection.h"
#include "Materials/MaterialParameterCollectionInstance.h"

UBSBodycamCameraComponent::UBSBodycamCameraComponent()
{
	bUsePawnControlRotation = false; // GetCameraView decides the direction.

	// PlayerFov is horizontal on every screen shape, so WidenFov can be exact.
	bOverrideAspectRatioAxisConstraint = true;
	AspectRatioAxisConstraint = AspectRatio_MaintainXFOV;

	FPostProcessSettings& P = PostProcessSettings;

	// How the sensor meters and how fast it follows. The range it may move in is
	// NOT set here: a camera's settings win over every volume, and the range has
	// to change between indoors and out.
	P.bOverride_AutoExposureMethod = true;
	P.AutoExposureMethod = AEM_Histogram;
	P.bOverride_AutoExposureSpeedUp = true;
	P.AutoExposureSpeedUp = 1.4f;
	P.bOverride_AutoExposureSpeedDown = true;
	P.AutoExposureSpeedDown = 0.8f;

	// Local exposure exists to rescue shadows. A cheap sensor cannot.
	P.bOverride_LocalExposureShadowContrastScale = true;
	P.LocalExposureShadowContrastScale = 1.f;
	P.bOverride_LocalExposureHighlightContrastScale = true;
	P.LocalExposureHighlightContrastScale = 1.f;

	// Veiling glare, then the short shutter of a small sensor in daylight.
	P.bOverride_BloomIntensity = true;
	P.BloomIntensity = 1.1f;
	P.bOverride_MotionBlurAmount = true;
	P.MotionBlurAmount = 0.35f;
	P.bOverride_MotionBlurMax = true;
	P.MotionBlurMax = 3.f;

	// The lens material does these, and doing them twice is what looks fake.
	P.bOverride_VignetteIntensity = true;
	P.VignetteIntensity = 0.f;
	P.bOverride_SceneFringeIntensity = true;
	P.SceneFringeIntensity = 0.f;
	P.bOverride_FilmGrainIntensity = true;
	P.FilmGrainIntensity = 0.f;
}

void UBSBodycamCameraComponent::BeginPlay()
{
	Super::BeginPlay();
	if (LensMaterial)
	{
		AddOrUpdateBlendable(LensMaterial, 1.f);
	}
}

void UBSBodycamCameraComponent::GetCameraView(float DeltaTime, FMinimalViewInfo& DesiredView)
{
	Super::GetCameraView(DeltaTime, DesiredView);

	const APawn* Pawn = Cast<APawn>(GetOwner());
	const USceneComponent* Mount = GetAttachParent();
	if (!Pawn || !Mount)
	{
		return;
	}
	const FRotator View = Pawn->GetViewRotation();

	// The camera manager calls this after animation and physics, so the socket is
	// this frame's. Take out the pitch the spine was told to make, or looking down
	// would be mistaken for a stumble.
	const FQuat Bow = FRotator(FRotator::NormalizeAxis(View.Pitch) * SpinePitchShare, 0.0, 0.0).Quaternion();
	const FQuat MountLocal =
		Bow.Inverse() * Pawn->GetActorQuat().Inverse() * Mount->GetSocketQuaternion(GetAttachSocketName());
	if (!bMountSettled)
	{
		SettledMount = MountLocal;
		LastYaw = View.Yaw;
		bMountSettled = true;
	}

	// Keep what moves quickly (footfalls, recoil, a hit); drop what is slow (the
	// breathing idle, the lean of a run).
	SettledMount = FQuat::Slerp(SettledMount, MountLocal, 1.f - FMath::Exp(-4.f * DeltaTime));
	FQuat Shake = FQuat::Slerp(FQuat::Identity, MountLocal * SettledMount.Inverse(), MountShake);
	const double Angle = FMath::RadiansToDegrees(Shake.GetAngle());
	if (Angle > MaxShakeDegrees)
	{
		Shake = FQuat::Slerp(FQuat::Identity, Shake, static_cast<float>(MaxShakeDegrees / Angle));
	}
	DesiredView.Rotation = (View.Quaternion() * Shake).Rotator();

	const APlayerController* PC = Cast<APlayerController>(Pawn->GetController());
	int32 Width = 0;
	int32 Height = 0;
	if (PC && PC->IsLocalController())
	{
		PC->GetViewportSize(Width, Height);
	}
	const double Aspect = Width > 0 && Height > 0 ? static_cast<double>(Width) / Height : DesiredView.AspectRatio;
	DesiredView.FOV = BSLens::WidenFov(PlayerFov, Aspect, Distortion);

	// Rolling shutter: the sensor reads the bottom row 1/90 s after the top one.
	float Skew = 0.f;
	if (DeltaTime > 0.f && MountShake > 0.f)
	{
		const double YawRate = FMath::DegreesToRadians(FRotator::NormalizeAxis(View.Yaw - LastYaw)) / DeltaTime;
		const double Across = 2.0 * FMath::Tan(FMath::DegreesToRadians(DesiredView.FOV * 0.5));
		Skew = static_cast<float>(FMath::Clamp(YawRate / 90.0 / Across, -0.03, 0.03));
	}
	LastYaw = View.Yaw;

	if (Width > 0)
	{
		Publish(DesiredView, Aspect, Skew);
	}
}

void UBSBodycamCameraComponent::Publish(const FMinimalViewInfo& View, double Aspect, float Skew) const
{
	UWorld* World = GetWorld();
	UMaterialParameterCollectionInstance* Out =
		World && Parameters ? World->GetParameterCollectionInstance(Parameters) : nullptr;
	if (!Out)
	{
		return;
	}
	Out->SetScalarParameterValue(TEXT("Distortion"), Distortion);
	Out->SetScalarParameterValue(TEXT("Skew"), Skew);

	static const FName Slots[] = {
		TEXT("Face0"), TEXT("Face1"), TEXT("Face2"), TEXT("Face3"),
		TEXT("Face4"), TEXT("Face5"), TEXT("Face6"), TEXT("Face7")};
	constexpr double RadiusCm = 17.0;
	constexpr double RangeCm = 3500.0;

	// Projected with the view that is about to be drawn, not with
	// ProjectWorldLocationToScreen: that one still has the last frame's, and in a
	// fast turn a frame is wider than a face.
	TArray<FVector4, TInlineAllocator<16>> Faces;
	for (TActorIterator<ABSCharacter> It(World); It; ++It)
	{
		const USkeletalMeshComponent* Body = It->GetMesh();
		if (*It == GetOwner() || !Body)
		{
			continue;
		}
		const FVector Head = Body->GetSocketLocation(HeadBone) + FVector(0.0, 0.0, 9.0);
		const FVector4 Face = BSLens::ProjectSphere(
			View.Rotation.UnrotateVector(Head - View.Location), RadiusCm, View.FOV, Aspect);
		if (Face.W > 0.0 && Face.W < RangeCm)
		{
			Faces.Add(Face);
		}
	}
	Faces.Sort([](const FVector4& A, const FVector4& B) { return A.W < B.W; });

	for (int32 Index = 0; Index < UE_ARRAY_COUNT(Slots); ++Index)
	{
		const FVector4 Face = Faces.IsValidIndex(Index) ? Faces[Index] : FVector4(0.0, 0.0, 0.0, 0.0);
		Out->SetVectorParameterValue(Slots[Index], FLinearColor(Face.X, Face.Y, Face.Z, Face.W));
	}
}
```

The camera manager adds camera shakes after this runs. Keep their rotation under
a degree, or call `Publish` from your own `APlayerCameraManager::UpdateCamera`
instead, so the faces are projected with the final view.

### 2.2 The lens material: `M_PP_Bodycam`

1. New material. **Material Domain** _Post Process_; **Blendable Location** _Scene
   Color After Tonemapping_ (`BL_SceneColorAfterTonemapping`). A recorder works
   on the finished picture: noise and sharpening belong in display values.
2. Create `MPC_Bodycam` with vectors `Face0` … `Face7` and scalars `Distortion`
   and `Skew`. The component writes all ten, so the picture and the field of view
   it was drawn with can never disagree.
3. Place the nodes below and wire them into one **Custom** node named
   `BodycamLens`, output type _CMOT Float 3_, then into **Emissive Color**.

| Node                                                 | Custom input         | Value                              |
| :--------------------------------------------------- | :------------------- | :--------------------------------- |
| `SceneTexture:PostProcessInput0` → _Color_           | `SceneIn`            | binds the texture the code samples |
| `SceneTexture:SceneDepth` → _Color_                  | `DepthIn`            | binds depth for the face test      |
| `ScreenPosition` → _ViewportUV_                      | `UV`                 |                                    |
| `ViewSize` → R ÷ G                                   | `Aspect`             |                                    |
| `ViewSize`                                           | `Pixels`             |                                    |
| `Time`                                               | `T`                  |                                    |
| Scalar parameter `Aberration`                        | `Aberration`         | 0.0045                             |
| Scalar parameter `Sharpen`                           | `Sharpen`            | 0.45                               |
| Scalar parameter `Noise`                             | `Noise`              | 0.06 by day, 0.13 at night         |
| Scalar parameter `Vignette`                          | `Vignette`           | 0.5                                |
| `CollectionParameter` nodes, `Distortion` and `Skew` | `Distortion`, `Skew` | from the camera component          |
| Eight `CollectionParameter` nodes, `Face0`–`Face7`   | `F0` … `F7`          | from the camera component          |

```hlsl
// Custom node: BodycamLens (CMOT Float 3)
struct FBodycam
{
	float4 Faces[8];
	float Aspect;

	float DepthAt(float2 V)
	{
		return SceneTextureLookup(ViewportUVToSceneTextureUV(saturate(V), 1), 1, false).r;
	}

	// The mosaic. Six blocks from crown to chin at any range, so a face is as
	// unreadable at two metres as at twenty. Works on the undistorted picture,
	// which is the space the heads were projected in.
	float2 Mosaic(float2 V)
	{
		float Here = DepthAt(V);
		for (int I = 0; I < 8; I++)
		{
			float4 F = Faces[I];
			if (F.z <= 0.0 || Here < F.w - 40.0) continue; // empty, or behind something
			float2 Block = float2(F.z / 3.0 / Aspect, F.z / 3.0);
			float2 At = floor((V - F.xy) / Block) + 0.5;
			float2 Oval = At / 3.0 / float2(0.86, 1.0);
			if (dot(Oval, Oval) <= 1.0) return F.xy + At * Block;
		}
		return V;
	}

	float3 Tap(float2 V)
	{
		return SceneTextureLookup(ViewportUVToSceneTextureUV(saturate(Mosaic(V)), 14), 14, true).rgb;
	}

	float3 Hash(float3 P)
	{
		P = frac(P * float3(0.1031, 0.1030, 0.0973));
		P += dot(P, P.yxz + 33.33);
		return frac((P.xxy + P.yxx) * P.zyx);
	}
};

FBodycam B;
B.Faces[0] = F0; B.Faces[1] = F1; B.Faces[2] = F2; B.Faces[3] = F3;
B.Faces[4] = F4; B.Faces[5] = F5; B.Faces[6] = F6; B.Faces[7] = F7;
B.Aspect = Aspect;

// 1. Barrel. The corner maps to the corner, so there is never a black border,
//    and the centre does not move. Same line as BSLens::SourceScale.
float2 C = UV - 0.5;
float2 P = C * 2.0 * float2(Aspect, 1.0);
float Rho2 = dot(P, P) / (Aspect * Aspect + 1.0);
float2 Bent = C * (1.0 + Distortion * Rho2) / (1.0 + Distortion);
float2 Src = 0.5 + Bent;
Src.x += Skew * C.y; // the bottom row is read last, when the view has turned further

// 2. Lateral colour: nothing in the middle, a fringe at the rim.
float2 Fringe = Bent * Aberration * Rho2;
float3 Colour = float3(B.Tap(Src + Fringe).r, B.Tap(Src).g, B.Tap(Src - Fringe).b);

// 3. The recorder: sharpen the middle, soften the rim, keep colour coarser than light.
float2 O = (0.9 + 1.4 * Rho2) / Pixels;
float3 Ring = 0.25 * (B.Tap(Src + O) + B.Tap(Src - O)
	+ B.Tap(Src + O * float2(1, -1)) + B.Tap(Src + O * float2(-1, 1)));
const float3 LumaWeights = float3(0.2126, 0.7152, 0.0722);
float L = dot(Colour, LumaWeights);
float RingL = dot(Ring, LumaWeights);
float Detail = clamp(L - RingL, -0.06, 0.06);
float Sharp = L + Detail * lerp(Sharpen, -0.8, smoothstep(0.3, 1.0, Rho2));
Colour = Sharp + lerp(Colour - L, Ring - RingL, 0.6);

// 4. High-ISO noise at the sensor's rate, heaviest in shade and gone in clipped black.
float Tick = floor(T * 30.0);
float2 Cell = UV * Pixels;
float3 Grain = lerp(B.Hash(float3(Cell, Tick)), B.Hash(float3(floor(Cell / 2.5), Tick + 17.0)), 0.45) - 0.5;
Grain = lerp(Grain.ggg, Grain, 0.35);
float Shade = saturate(Sharp);
Colour += Grain * Noise * lerp(1.5, 0.45, Shade) * smoothstep(0.0, 0.05, Shade);

// 5. The barrel of the lens closes in on the corners.
Colour *= 1.0 - Vignette * smoothstep(0.45, 1.05, Rho2);
return saturate(Colour);
```

Four rules keep it honest:

- **Render wide, then bend.** The lens crops the sides. `WidenFov` draws exactly
  enough extra for the field the player chose to reach both edges. Without it,
  "fisheye" is only a smaller field of view.
- **Overscan costs sharpness in the middle.** Leave _r.ScreenPercentage_ at 100 or
  above under TSR while tuning, and let the sharpening hide the rest.
- **Shake is a setting.** `MountShake` at 0 also turns the rolling shutter off. Put
  it in the options menu, with `Distortion`.
- **The mosaic is not a hitbox.** It must never change what is hit, or what an
  AI may see.

If heads are separate meshes anyway, a stencil works too: _Render CustomDepth
Pass_ with stencil 250 on the head, and test `CustomStencil` in place of the
projected ovals. It hugs the silhouette, but it costs a custom-depth draw per
character and cannot cover hair cards that are outside the mesh.

### 2.3 Exposure and Lumen

The two effects asked for are one setting read in two directions. Dazzle on
leaving a hangar is a _slow_ response to brightness; crushed black indoors is a
_floor_ the exposure is not allowed to go below.

The camera component sets how the sensor meters and how fast it follows. The
range belongs to post-process volumes, because it changes from place to place: one
unbound volume for the level, and one for each interior.

Project Settings → Rendering: **Extend default luminance range in Auto Exposure
settings** on, so every number below is EV100. Dynamic Global Illumination and
Reflections: _Lumen_. Use physical light units.

| Setting               | Value                                     | Why                                                                   |
| :-------------------- | :---------------------------------------- | :-------------------------------------------------------------------- |
| Metering              | Histogram, 70–97 %                        | ignores the sun's disc and the black corners                          |
| Min EV100             | 3                                         | an unlit room is about −2 to 1, so it stays black until a torch is on |
| Max EV100             | 13                                        | midday is about 15, so the sky clips even once settled                |
| Speed Up              | 1.4                                       | dark to bright: about a second and a half of white-out                |
| Speed Down            | 0.8                                       | bright to dark: slower still                                          |
| Exposure Compensation | −0.3                                      | indoors reads underexposed, not grey                                  |
| Local Exposure, both  | 1.0                                       | off; it would lift the very blacks you are crushing                   |
| Directional light     | 75,000–100,000 lux                        | the gap between sun and room is what makes the iris work              |
| Sky light             | Real Time Capture, Lower Hemisphere black | no free light through floors                                          |
| Torch                 | spot, 600–1,200 lm, 12°/28° cone          | the player's only way to raise the floor indoors                      |

Then, for Lumen:

- Close the building. A one-sided wall or a 5 cm wall leaks daylight and lifts
  every black; use walls 10 cm or thicker and check _Lumen Scene_ view.
- Raise **Final Gather Lighting Update Speed** and **Lumen Scene Lighting Update
  Speed** to 2–3 in the interior post-process volume, or the bounce from a
  moving torch arrives late.
- In the tone mapper, steepen the _Toe_ (0.65–0.7) and set _Black Clip_ near
  0.01. Pull saturation to about 0.8 and the white balance slightly cold.
- Each interior volume lowers **Max EV100** to 9, so a doorway seen from inside is
  a white rectangle. Walking out crosses into the outdoor volume; give the interior
  one a blend radius of 2–3 m, so the range opens as you step through.

### 2.4 Seeing your own body: feet, spine, hands

In `ABP_Operator`, after locomotion and in this order:

1. **Upper-body slot.** _Layered Blend per Bone_ at `spine_01`, mesh-space
   rotation, with the `UpperBody` montage slot. Reloads play here.
2. **Spine pitch.** Spread the view pitch over the spine so the chest, and the
   camera on it, really turn. In `CR_OperatorBody` add
   `Pitch × weight` about each bone's side axis:

   | Bone     | Looking down | Looking up |
   | :------- | -----------: | ---------: |
   | spine_01 |         0.10 |       0.05 |
   | spine_02 |         0.15 |       0.10 |
   | spine_03 |         0.20 |       0.20 |
   | spine_04 |         0.20 |       0.25 |
   | spine_05 |         0.15 |       0.25 |

   The rest goes to the neck. Below −50°, also move the pelvis back by up to
   6 cm and pitch it forward 8°: a person folds at the hips to see their boots,
   and it brings the chest rig, thighs and feet into the frame rather than the
   inside of the collar.

3. **Weapon.** Rotate the hand IK root by the free-aim rotation
   (`GetWeaponRotation()`) about the _shoulder_, not the grip, then solve both
   arms with _Two Bone IK_: right hand to the grip, left hand to a
   `handguard_l` socket on the weapon.
4. **Feet.** The **Foot Placement** node (Animation Warping plugin) traces the
   ground, plants the feet and drops the pelvis. Set _Plant Settings → Speed
   Threshold_ from your walk cycle's foot speed, and drive _Alpha_ to 0 while
   falling. On older versions, do the same in Control Rig: sphere-trace from
   each foot, lower the pelvis by the _larger_ drop, then solve the legs with
   _Basic IK_ and align the ankle to the normal, clamped to 30°.
5. **Physical animation** blends last, by the physics system, after the graph.

On proxies further than 25 m skip steps 3 and 4 with an LOD threshold on each
node.

### 2.5 The Physical Animation Component

**Physics asset, `PHYS_Operator`:**

1. One capsule per major bone, 14–18 bodies. Neighbouring bodies must not
   overlap, or they push apart the moment they simulate: disable their collision
   pair.
2. Constraints: knees and elbows are hinges (Swing 2 and Twist _Locked_,
   Swing 1 _Limited_); spine 10–15° each way; neck 25°.
3. Total mass near 90 kg with kit, pelvis and chest heaviest.
4. In the profile menu, create a **physical animation profile** `Flinch` and give
   every body from `spine_01` up, and both legs, _Orientation Strength_ 4000,
   _Angular Velocity Strength_ 200, _Position Strength_ 0, _Velocity Strength_ 0,
   _Is Local Simulation_ on. Local simulation drives each bone relative to its
   parent, so a hit arm flails and the feet stay where locomotion put them.
   Tune from there: too stiff looks like nothing happened, too loose like a
   puppet.

**Mesh on the character:** collision _Query and Physics_, object type _Pawn_,
_Update Joints from Animation_ on, _Simulation Generates Hit Events_ off, and
_Visibility Based Anim Tick Option_ set to _Always Tick Pose and Refresh Bones_
on the server only if it needs bone-accurate hits.

**Reacting.** A non-lethal hit simulates the smallest part of the body that
explains it, lets the motors pull it back to the animation, and fades the
physics weight to zero. The pelvis is never simulated on a living character: the
capsule and the root would part company.

```cpp
// File: Combat/BSHitReactionComponent.h
#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Engine/NetSerialization.h"
#include "BSHitReactionComponent.generated.h"

class UPhysicalAnimationComponent;
class USkeletalMeshComponent;

UCLASS(ClassGroup = (Blacksite), meta = (BlueprintSpawnableComponent))
class BLACKSITE_API UBSHitReactionComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UBSHitReactionComponent();

	/** Server: a round landed and did not kill. Cosmetic, so a lost packet costs a flinch. */
	UFUNCTION(NetMulticast, Unreliable)
	void MulticastFlinch(FName Bone, FVector_NetQuantize Location, FVector_NetQuantizeNormal Direction, uint8 Strength);

	/** Server: this one killed. Reliable: a body left standing is a bug people see. */
	UFUNCTION(NetMulticast, Reliable)
	void MulticastDie(FName Bone, FVector_NetQuantize Location, FVector_NetQuantizeNormal Direction, uint8 Strength);

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	/** Impulse at full strength, in kg cm/s. */
	UPROPERTY(EditDefaultsOnly, Category = "Hits")
	float FullImpulse = 9000.f;

	/** Seconds the reaction holds, and then takes to fade into locomotion. */
	UPROPERTY(EditDefaultsOnly, Category = "Hits")
	float HoldSeconds = 0.08f;

	UPROPERTY(EditDefaultsOnly, Category = "Hits")
	float FadeSeconds = 0.45f;

protected:
	virtual void BeginPlay() override;

private:
	FName SimulatedRootFor(FName Bone) const;
	void StopSimulating();

	UPROPERTY(Transient)
	TObjectPtr<UPhysicalAnimationComponent> Motors;

	UPROPERTY(Transient)
	TObjectPtr<USkeletalMeshComponent> Body;

	FName SimulatedRoot;
	float Elapsed = 0.f;
	bool bDead = false;
};
```

```cpp
// File: Combat/BSHitReactionComponent.cpp
#include "Combat/BSHitReactionComponent.h"

#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "PhysicsEngine/PhysicalAnimationComponent.h"

UBSHitReactionComponent::UBSHitReactionComponent()
{
	SetIsReplicatedByDefault(true); // For the multicasts; nothing else is sent.
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.bStartWithTickEnabled = false;
}

void UBSHitReactionComponent::BeginPlay()
{
	Super::BeginPlay();
	const ACharacter* Character = Cast<ACharacter>(GetOwner());
	Body = Character ? Character->GetMesh() : nullptr;
	Motors = GetOwner()->FindComponentByClass<UPhysicalAnimationComponent>();
	if (Motors && Body)
	{
		Motors->SetSkeletalMeshComponent(Body);
	}
}

/** The joint a hit bends at: never the pelvis, or the body leaves its capsule. */
FName UBSHitReactionComponent::SimulatedRootFor(FName Bone) const
{
	static const FName Roots[] = {
		TEXT("upperarm_l"), TEXT("upperarm_r"), TEXT("thigh_l"), TEXT("thigh_r"), TEXT("neck_01")};
	for (const FName& Root : Roots)
	{
		if (Bone == Root || Body->BoneIsChildOf(Bone, Root))
		{
			return Root;
		}
	}
	return TEXT("spine_02");
}

void UBSHitReactionComponent::MulticastFlinch_Implementation(
	FName Bone, FVector_NetQuantize Location, FVector_NetQuantizeNormal Direction, uint8 Strength)
{
	if (bDead || !Body || !Motors || IsNetMode(NM_DedicatedServer))
	{
		return;
	}
	const FName Root = SimulatedRootFor(Bone);
	if (SimulatedRoot != Root)
	{
		StopSimulating(); // A second hit elsewhere takes over from the first.
	}
	SimulatedRoot = Root;
	Elapsed = 0.f;

	Body->SetAllBodiesBelowSimulatePhysics(Root, true, true);
	Motors->ApplyPhysicalAnimationProfileBelow(Root, TEXT("Flinch"), true, false);
	Body->SetAllBodiesBelowPhysicsBlendWeight(Root, 1.f, false, true);
	Body->AddImpulseAtLocation(FVector(Direction) * FullImpulse * (Strength / 255.f), Location, Bone);
	SetComponentTickEnabled(true);
}

void UBSHitReactionComponent::TickComponent(
	float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	Elapsed += DeltaTime;
	const float Fade = FMath::Clamp((Elapsed - HoldSeconds) / FadeSeconds, 0.f, 1.f);
	if (Fade >= 1.f || bDead)
	{
		StopSimulating();
		return;
	}
	Body->SetAllBodiesBelowPhysicsBlendWeight(SimulatedRoot, 1.f - FMath::SmoothStep(0.f, 1.f, Fade), false, true);
}

void UBSHitReactionComponent::StopSimulating()
{
	SetComponentTickEnabled(false);
	if (bDead || !Body || SimulatedRoot.IsNone())
	{
		return;
	}
	Body->SetAllBodiesBelowPhysicsBlendWeight(SimulatedRoot, 0.f, false, true);
	Body->SetAllBodiesBelowSimulatePhysics(SimulatedRoot, false, true);
	SimulatedRoot = NAME_None;
}

void UBSHitReactionComponent::MulticastDie_Implementation(
	FName Bone, FVector_NetQuantize Location, FVector_NetQuantizeNormal Direction, uint8 Strength)
{
	ACharacter* Character = Cast<ACharacter>(GetOwner());
	if (bDead || !Character || !Body)
	{
		return;
	}
	bDead = true;
	SetComponentTickEnabled(false);
	Character->GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Character->GetCharacterMovement()->DisableMovement();
	if (IsNetMode(NM_DedicatedServer))
	{
		return; // Bodies are for looking at; each client drops its own.
	}
	if (Motors)
	{
		// The muscles go slack rather than vanish, so the legs give way unevenly.
		Motors->ApplyPhysicalAnimationProfileBelow(TEXT("pelvis"), TEXT("Flinch"), true, false);
		Motors->SetStrengthMultiplyer(0.05f);
	}
	const FVector Carried = Character->GetVelocity();
	Body->SetCollisionProfileName(TEXT("Ragdoll"));
	Body->SetAllBodiesSimulatePhysics(true);
	Body->SetAllBodiesPhysicsBlendWeight(1.f);
	Body->SetAllPhysicsLinearVelocity(Carried);
	Body->AddImpulseAtLocation(FVector(Direction) * FullImpulse * (Strength / 255.f), Location, Bone);
}
```

**Stumbling** is movement, not only animation, so it must be predicted. On a leg
hit the server sets a replicated `StumbleEndsAt` (server world time) on the
character; your `UCharacterMovementComponent` subclass returns a lower
`GetMaxSpeed()` until then on both sides; and a short additive stumble montage
plays over it. Do not launch the character: the correction it causes on the
owning client is worse than the effect.

### 2.6 Occlusion, reverb and pressure

**Attenuation** (`ATT_Gunshot`, and the same shape for footsteps):

| Setting                                        | Gunshot                               | Footstep              |
| :--------------------------------------------- | :------------------------------------ | :-------------------- |
| Shape, inner radius, falloff                   | Sphere, 4 m, 600 m                    | Sphere, 1 m, 28 m     |
| Function                                       | Natural Sound, −60 dB                 | Natural Sound, −60 dB |
| Air absorption: low-pass at min / max distance | 20 kHz / 1.8 kHz                      | 20 kHz / 7 kHz        |
| `bEnableOcclusion`, `OcclusionTraceChannel`    | on, a custom `AudioOcclusion` channel | same                  |
| `OcclusionLowPassFilterFrequency`              | 900 Hz                                | 600 Hz                |
| `OcclusionVolumeAttenuation`                   | 0.55                                  | 0.35                  |
| `OcclusionInterpolationTime`                   | 0.15 s                                | 0.12 s                |
| `bUseComplexCollisionForOcclusion`             | off                                   | off                   |
| Reverb send                                    | 0.15 near, 0.9 far                    | 0.1 near, 0.5 far     |

Use a trace channel of its own. On _Visibility_, glass, foliage and other players
all muffle sound. The engine's occlusion is a single line trace, on or off: a
door frame between you and a rifle is a wall. For gunshots that is good enough,
because `OcclusionInterpolationTime` hides the switch; if footsteps through
doorways matter to you, trace three rays (centre and one metre to each side) and
drive the filter from the share that is blocked.

**Rooms.** Put an **Audio Gameplay Volume** on each interior with these
components: _Reverb_ (a convolution or plate preset per room size), _Attenuation_
and _Filter_ (what the outside sounds like from in here), and _Submix Send_ (to
`SMX_ReverbIndoor` from inside). Mark the sound classes _Apply Ambient Volumes_.
Outdoors sends to `SMX_ReverbOutdoor`: a long, dark tail with 80–120 ms of
pre-delay, which is what a shot across an apron comes back as.

**The shot.** `MS_Gunshot` has four layers: the crack, the body, the mechanical
noise and the tail. Give it an `Enclosure` input (0 open air, 1 a small room)
and crossfade between two tails with it; set it once per shot from the
_shooter's_ enclosure, so a rifle fired inside a hangar sounds like a hangar to
someone standing outside. Delay each layer except the crack of a passing round
by distance ÷ 343 m/s.

**Pressure.** One number, `HearingLoss`, 0 to 1. Loud rounds raise it, more in a
room and less through a wall; it falls over several seconds. It drives the
low-pass on the world, the ringing, and nothing else, so they can never disagree:

```cpp
// File: Audio/BSAcousticsComponent.h
#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "BSAcousticsComponent.generated.h"

class UAudioComponent;
class UCameraShakeBase;
class USoundBase;
class USubmixEffectFilterPreset;

/** What a loud round does to the person hearing it. Owning client only. */
UCLASS(ClassGroup = (Blacksite), meta = (BlueprintSpawnableComponent))
class BLACKSITE_API UBSAcousticsComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UBSAcousticsComponent();

	/**
	 * Call from the cosmetic side of every shot and explosion, on each client.
	 * Loudness: 0.05 suppressed pistol, 0.35 rifle, 1 heavy calibre, 3 grenade.
	 */
	UFUNCTION(BlueprintCallable, Category = "Acoustics")
	void NotifyPressure(FVector Origin, float Loudness);

	/**
	 * 0 in the open, 1 in a small closed room. Traced when asked, at most four times
	 * a second, so it also answers for another player's character: MS_Gunshot takes
	 * the shooter's, not the listener's.
	 */
	UFUNCTION(BlueprintCallable, Category = "Acoustics")
	float GetEnclosure();

	UFUNCTION(BlueprintPure, Category = "Acoustics")
	float GetHearingLoss() const { return HearingLoss; }

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	/** The low-pass preset in SMX_World's effect chain. */
	UPROPERTY(EditDefaultsOnly, Category = "Acoustics")
	TObjectPtr<USubmixEffectFilterPreset> WorldLowPass;

	/** A looping tone routed to SMX_Head, which the low-pass does not touch. */
	UPROPERTY(EditDefaultsOnly, Category = "Acoustics")
	TObjectPtr<USoundBase> Tinnitus;

	UPROPERTY(EditDefaultsOnly, Category = "Acoustics")
	TSubclassOf<UCameraShakeBase> PressureShake;

	UPROPERTY(EditDefaultsOnly, Category = "Acoustics")
	float RecoverySeconds = 3.5f;

protected:
	virtual void BeginPlay() override;

private:
	float MeasureEnclosure() const;
	void ApplyHearing();

	UPROPERTY(Transient)
	TObjectPtr<UAudioComponent> Ringing;

	float Enclosure = 0.f;
	float HearingLoss = 0.f;
	float AppliedLoss = -1.f;
	double MeasuredAt = -1.0;
};
```

```cpp
// File: Audio/BSAcousticsComponent.cpp
#include "Audio/BSAcousticsComponent.h"

#include "Camera/CameraShakeBase.h"
#include "Components/AudioComponent.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "SubmixEffects/SubmixEffectFilter.h"

UBSAcousticsComponent::UBSAcousticsComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
}

void UBSAcousticsComponent::BeginPlay()
{
	Super::BeginPlay();
	const APawn* Pawn = Cast<APawn>(GetOwner());
	const bool bMine = Pawn && Pawn->IsLocallyControlled() && !IsNetMode(NM_DedicatedServer);
	SetComponentTickEnabled(bMine);
	if (bMine && Tinnitus)
	{
		// Not auto-destroyed: it stops and starts for as long as the player lives.
		Ringing = UGameplayStatics::CreateSound2D(this, Tinnitus, 1.f, 1.f, 0.f, nullptr, false, false);
	}
}

float UBSAcousticsComponent::MeasureEnclosure() const
{
	// Nine rays: one straight up, which counts for three, and eight around.
	const FVector From = GetOwner()->GetActorLocation() + FVector(0.0, 0.0, 60.0);
	constexpr float ReachCm = 1200.f;
	FCollisionQueryParams Query(SCENE_QUERY_STAT(BSEnclosure), false, GetOwner());
	const auto Closed = [&](const FVector& Direction)
	{
		FHitResult Hit;
		const bool bHit = GetWorld()->LineTraceSingleByChannel(
			Hit, From, From + Direction * ReachCm, ECC_Visibility, Query);
		return bHit ? 1.f - 0.5f * Hit.Distance / ReachCm : 0.f;
	};
	float Sum = 3.f * Closed(FVector(0.0, 0.0, 1.0));
	for (int32 Index = 0; Index < 8; ++Index)
	{
		Sum += Closed(FRotator(15.0, Index * 45.0, 0.0).Vector());
	}
	return Sum / 11.f;
}

float UBSAcousticsComponent::GetEnclosure()
{
	const double Now = GetWorld()->GetTimeSeconds();
	if (MeasuredAt < 0.0 || Now - MeasuredAt > 0.25)
	{
		MeasuredAt = Now;
		Enclosure = MeasureEnclosure();
	}
	return Enclosure;
}

void UBSAcousticsComponent::NotifyPressure(FVector Origin, float Loudness)
{
	const APawn* Pawn = Cast<APawn>(GetOwner());
	APlayerController* PC = Pawn ? Cast<APlayerController>(Pawn->GetController()) : nullptr;
	if (!PC || !PC->IsLocalController())
	{
		return;
	}
	const FVector Ear = Pawn->GetPawnViewLocation();
	const float Metres = FMath::Max(1.f, static_cast<float>(FVector::Dist(Ear, Origin)) / 100.f);

	FHitResult Wall;
	FCollisionQueryParams Query(SCENE_QUERY_STAT(BSPressure), false, GetOwner());
	const bool bBlocked = Metres > 2.f &&
		GetWorld()->LineTraceSingleByChannel(Wall, Origin, Ear, ECC_Visibility, Query);

	// Pressure falls with distance; a room gives it back; a wall takes most of it.
	const float Dose = Loudness / Metres * (1.f + 1.6f * GetEnclosure()) * (bBlocked ? 0.3f : 1.f);
	if (Dose < 0.05f)
	{
		return;
	}
	if (PressureShake)
	{
		PC->ClientStartCameraShake(PressureShake, FMath::Min(Dose, 1.5f));
	}
	// Approaches 1 and never passes it, so a burst adds up without a special case.
	HearingLoss += (1.f - HearingLoss) * (1.f - FMath::Exp(-0.55f * FMath::Max(0.f, Dose - 0.25f)));
}

void UBSAcousticsComponent::TickComponent(
	float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	HearingLoss *= FMath::Exp(-DeltaTime / RecoverySeconds);
	if (HearingLoss < 0.01f)
	{
		HearingLoss = 0.f;
	}
	if (FMath::Abs(HearingLoss - AppliedLoss) > 0.005f || (HearingLoss == 0.f && AppliedLoss != 0.f))
	{
		ApplyHearing();
	}
}

void UBSAcousticsComponent::ApplyHearing()
{
	AppliedLoss = HearingLoss;
	if (WorldLowPass)
	{
		// Even steps in pitch, from open to about 700 Hz.
		FSubmixEffectFilterSettings Settings;
		Settings.FilterType = ESubmixFilterType::LowPass;
		Settings.FilterFrequency = 20000.f * FMath::Pow(0.035f, HearingLoss);
		Settings.FilterQ = 0.7f;
		WorldLowPass->SetSettings(Settings);
	}
	if (Ringing)
	{
		const float Level = FMath::Square(FMath::Max(0.f, HearingLoss - 0.15f));
		if (Level > 0.f && !Ringing->IsPlaying())
		{
			Ringing->Play();
		}
		Ringing->SetVolumeMultiplier(Level);
		if (Level <= 0.f && Ringing->IsPlaying())
		{
			Ringing->Stop();
		}
	}
}
```

A submix effect preset is one object for the whole process, so in a single-process
Play In Editor session two clients would deafen each other. Test this with _Run
Under One Process_ off.

Use Audio Modulation for the _mix_, not the envelope: `CBM_Deafened` pulls
`CB_World` down 6 dB and pushes `CB_Head` up, with attack and release times set on
the mix. Activate it when `HearingLoss` passes 0.4 and deactivate it below 0.2.
Offer a setting that swaps the ringing for a soft filtered noise: a pure tone is
painful for people who have tinnitus.

## 3. The two systems in full

### 3.1 Free-aim deadzone, sway and inertia

The mouse moves the **weapon**. Inside the deadzone nothing else turns; as the
weapon nears the edge the camera begins to take a share; at the edge it takes all
of it. One rule makes this feel right rather than laggy:

> weapon movement + camera movement = mouse movement, every frame, exactly.

The barrel is never slower than the hand. Only how much of the turn is the body's
changes. The same rule covers aiming down the sights: the deadzone shrinks, and
whatever offset no longer fits is given to the camera, so the point of aim does
not jump.

Sway is separate. It is a spring behind the aim, driven by how fast the view
turns, how fast the feet move and how stressed the shooter is, and a heavier
weapon is a slower spring. It moves the barrel for real, and rounds go where the
barrel points. With no crosshair on screen, anything else would be a lie.

```cpp
// File: Weapons/BSFreeAimMath.h
#pragma once

#include "CoreMinimal.h"

/** Pure maths, X = yaw and Y = pitch in degrees. No UObject, so it can be unit tested. */
namespace BSFreeAim
{
	/** How far out an offset is, in deadzones: 0 at the centre, 1 on the edge. */
	inline double EdgeFraction(const FVector2D& Offset, const FVector2D& Half)
	{
		return FVector2D(Offset.X / Half.X, Offset.Y / Half.Y).Size();
	}

	/**
	 * Split look input between the weapon and the camera.
	 *
	 * Moves Offset, stays inside the ellipse, and returns the camera's share.
	 * (change in Offset) + (return value) == Look, always.
	 *
	 * Taken in small steps, so one fast frame and ten slow ones end in the same
	 * place: a flick at 30 fps must lead with the weapon as it does at 240.
	 */
	inline FVector2D ConsumeLook(FVector2D& Offset, const FVector2D& Look, const FVector2D& Half, double SoftStart)
	{
		// In units of the deadzone, where the ellipse is a circle of radius 1.
		const FVector2D Start(Offset.X / Half.X, Offset.Y / Half.Y);
		const FVector2D Whole(Look.X / Half.X, Look.Y / Half.Y);
		const int32 Steps = FMath::Clamp(static_cast<int32>(FMath::CeilToInt(Whole.Size() / 0.02)), 1, 256);
		const FVector2D Step = Whole / static_cast<double>(Steps);

		FVector2D At = Start;
		for (int32 Index = 0; Index < Steps; ++Index)
		{
			const double Radius = At.Size();
			const FVector2D Out = Radius > 1e-6 ? At / Radius : FVector2D::ZeroVector;
			// Only movement away from the centre is shared. Coming back, or round
			// the rim, is the weapon's alone: the camera never turns against the hand.
			const double Outward = FMath::Max(0.0, FVector2D::DotProduct(Step, Out));
			const double CameraShare = FMath::SmoothStep(SoftStart, 1.0, (At + Step * 0.5).Size());
			At = At + Step - Out * (Outward * CameraShare);
			if (At.Size() > 1.0)
			{
				At = At / At.Size();
			}
		}
		const FVector2D Next(At.X * Half.X, At.Y * Half.Y);
		const FVector2D Camera = Look - (Next - Offset);
		Offset = Next;
		return Camera;
	}

	/** The deadzone changed size: keep what fits and return the rest for the camera. */
	inline FVector2D Refit(FVector2D& Offset, const FVector2D& Half)
	{
		const double Fraction = EdgeFraction(Offset, Half);
		if (Fraction <= 1.0)
		{
			return FVector2D::ZeroVector;
		}
		const FVector2D Kept = Offset / Fraction;
		const FVector2D Excess = Offset - Kept;
		Offset = Kept;
		return Excess;
	}

	/** A damped spring in fixed steps, so 30 and 240 fps feel the same weight. */
	struct FSpring
	{
		FVector2D Value = FVector2D::ZeroVector;
		FVector2D Velocity = FVector2D::ZeroVector;

		void Step(const FVector2D& Target, double Hertz, double Damping, double DeltaTime)
		{
			const double Omega = 2.0 * UE_DOUBLE_PI * Hertz;
			double Left = FMath::Min(DeltaTime, 0.1);
			while (Left > 1e-6)
			{
				const double H = FMath::Min(Left, 1.0 / 240.0);
				Velocity += ((Target - Value) * (Omega * Omega) - Velocity * (2.0 * Damping * Omega)) * H;
				Value += Velocity * H;
				Left -= H;
			}
		}
	};

	/** One byte an axis. 127 is exactly the centre, so a rested weapon replicates as rested. */
	inline uint16 Pack(const FVector2D& Offset, const FVector2D& Half)
	{
		const auto Axis = [](double Value, double Limit)
		{
			return static_cast<uint16>(FMath::RoundToInt((FMath::Clamp(Value / Limit, -1.0, 1.0) + 1.0) * 127.0));
		};
		return static_cast<uint16>(Axis(Offset.X, Half.X) << 8 | Axis(Offset.Y, Half.Y));
	}

	inline FVector2D Unpack(uint16 Packed, const FVector2D& Half)
	{
		return FVector2D(
			((Packed >> 8) / 127.0 - 1.0) * Half.X,
			((Packed & 0xFF) / 127.0 - 1.0) * Half.Y);
	}
}
```

```cpp
// File: Weapons/BSFreeAimComponent.h
#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Weapons/BSFreeAimMath.h"
#include "BSFreeAimComponent.generated.h"

class UBSStressComponent;

/**
 * Where the weapon points, as against where the camera looks.
 *
 * The owning client simulates it. The offset goes to the server at 20 Hz and on
 * to everyone else, who only need it to pose the arms. Shots do not depend on
 * that stream: each carries its own direction, and the server asks
 * IsAimPlausible() before it believes one.
 */
UCLASS(ClassGroup = (Blacksite), meta = (BlueprintSpawnableComponent))
class BLACKSITE_API UBSFreeAimComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UBSFreeAimComponent();

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	/** From Enhanced Input, in degrees, sensitivity already applied. X right, Y up. */
	UFUNCTION(BlueprintCallable, Category = "Free Aim")
	void AddLookInput(FVector2D LookDegrees);

	/** 0 at the hip, 1 on the sights. */
	UFUNCTION(BlueprintCallable, Category = "Free Aim")
	void SetAds(float NewAds) { Ads = FMath::Clamp(NewAds, 0.f, 1.f); }

	/** Kilograms, loaded. A heavier weapon trails further and settles later. */
	UFUNCTION(BlueprintCallable, Category = "Free Aim")
	void SetWeaponMass(float Kilograms) { WeaponMass = FMath::Max(0.5f, Kilograms); }

	/** The weapon against the view, sway included: for the hand IK in the anim graph. */
	UFUNCTION(BlueprintPure, Category = "Free Aim")
	FRotator GetWeaponRotation() const;

	/** Where a round leaves for, in world space. */
	UFUNCTION(BlueprintPure, Category = "Free Aim")
	FVector GetAimDirection() const;

	/** Server: could this client's weapon have pointed that way? */
	bool IsAimPlausible(const FVector& ClaimedDirection) const;

	/** Half-angles of the deadzone, degrees. */
	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Deadzone")
	FVector2D HipDeadzone = FVector2D(9.0, 6.0);

	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Deadzone")
	FVector2D AdsDeadzone = FVector2D(1.6, 1.1);

	/** Where in the deadzone the camera starts to help, 0..1. */
	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Deadzone", meta = (ClampMin = "0", ClampMax = "0.95"))
	float SoftStart = 0.55f;

	/** Degrees the barrel trails for each degree a second of turning, at 3.5 kg. */
	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Inertia")
	float TurnLag = 0.014f;

	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Inertia")
	float MaxLag = 5.f;

	/** The spring at 3.5 kg: hertz, and damping below 1 so it overshoots a little. */
	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Inertia")
	float SpringHertz = 4.5f;

	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Inertia")
	float SpringDamping = 0.6f;

	/** Degrees of figure-eight at a full run. */
	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Sway")
	float StrideSway = 1.3f;

	/** Degrees of drift from breathing, calm and at full stress. */
	UPROPERTY(EditDefaultsOnly, Category = "Free Aim|Sway")
	FVector2D BreathSway = FVector2D(0.18, 0.85);

protected:
	virtual void BeginPlay() override;

private:
	UFUNCTION(Server, Unreliable)
	void ServerSetOffset(uint16 Packed);

	FVector2D CurrentDeadzone() const;
	FVector2D SwayTarget(float DeltaTime);
	void SendOffset(float DeltaTime);

	UPROPERTY(Replicated)
	uint16 ReplicatedOffset = 0;

	UPROPERTY(Transient)
	TObjectPtr<UBSStressComponent> Stress;

	FVector2D Offset = FVector2D::ZeroVector;
	BSFreeAim::FSpring Sway;
	FVector2D LookThisFrame = FVector2D::ZeroVector;
	float Ads = 0.f;
	float WeaponMass = 3.5f;
	float StridePhase = 0.f;
	float BreathPhase = 0.f;
	float SinceSent = 0.f;
	uint16 LastSent = 0;
};
```

```cpp
// File: Weapons/BSFreeAimComponent.cpp
#include "Weapons/BSFreeAimComponent.h"

#include "Combat/BSStressComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Net/UnrealNetwork.h"

UBSFreeAimComponent::UBSFreeAimComponent()
{
	SetIsReplicatedByDefault(true);
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.TickGroup = TG_PrePhysics;
	ReplicatedOffset = BSFreeAim::Pack(FVector2D::ZeroVector, HipDeadzone);
	LastSent = ReplicatedOffset;
}

void UBSFreeAimComponent::BeginPlay()
{
	Super::BeginPlay();
	Stress = GetOwner()->FindComponentByClass<UBSStressComponent>();

	// Input, then this, then the pose: the arms show this frame's aim.
	AddTickPrerequisiteActor(GetOwner());
	if (const ACharacter* Character = Cast<ACharacter>(GetOwner()))
	{
		Character->GetMesh()->AddTickPrerequisiteComponent(this);
	}
}

void UBSFreeAimComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME_CONDITION(UBSFreeAimComponent, ReplicatedOffset, COND_SkipOwner);
}

FVector2D UBSFreeAimComponent::CurrentDeadzone() const
{
	return HipDeadzone + (AdsDeadzone - HipDeadzone) * static_cast<double>(Ads);
}

void UBSFreeAimComponent::AddLookInput(FVector2D LookDegrees)
{
	LookThisFrame += LookDegrees;
	const FVector2D Turn = BSFreeAim::ConsumeLook(Offset, LookDegrees, CurrentDeadzone(), SoftStart);

	// RotationInput rather than SetControlRotation: the controller applies it later
	// this frame, with the camera manager's pitch limits.
	const APawn* Pawn = Cast<APawn>(GetOwner());
	if (APlayerController* PC = Pawn ? Cast<APlayerController>(Pawn->GetController()) : nullptr)
	{
		PC->RotationInput.Yaw += Turn.X;
		PC->RotationInput.Pitch += Turn.Y;
	}
}

/** Where the spring is being pulled to: behind the turn, round the stride, along the breath. */
FVector2D UBSFreeAimComponent::SwayTarget(float DeltaTime)
{
	const ACharacter* Character = Cast<ACharacter>(GetOwner());
	const double Mass = WeaponMass / 3.5;
	const double Steady = 1.0 - 0.75 * Ads;
	const double Stance = Character && Character->GetCharacterMovement()->IsCrouching() ? 0.6 : 1.0;

	// Inertia: the muzzle is left behind by a turn, further when it is heavier.
	FVector2D Lag = LookThisFrame * (-TurnLag * Mass / FMath::Max(DeltaTime, 1e-3f));
	if (Lag.Size() > MaxLag)
	{
		Lag = Lag * (MaxLag / Lag.Size());
	}

	// Stride: a figure of eight, once across for every two steps.
	const double Speed = Character ? Character->GetVelocity().Size2D() : 0.0;
	StridePhase += static_cast<float>(Speed) * DeltaTime * 0.0095f;
	const double Stride = StrideSway * FMath::Clamp(Speed / 600.0, 0.0, 1.0);
	const FVector2D Walk(FMath::Sin(StridePhase) * Stride, FMath::Sin(2.f * StridePhase) * Stride * 0.5);

	// Breath: quicker and deeper under fire.
	const float Load = Stress ? Stress->GetStress() : 0.f;
	BreathPhase += DeltaTime * FMath::Lerp(1.5f, 4.2f, Load);
	const double Depth = FMath::Lerp(BreathSway.X, BreathSway.Y, static_cast<double>(Load));
	const FVector2D Breath(FMath::Sin(BreathPhase * 0.53f) * Depth * 0.6, FMath::Sin(BreathPhase) * Depth);

	return Lag * Steady + (Walk + Breath) * (Steady * Stance);
}

void UBSFreeAimComponent::TickComponent(
	float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	const APawn* Pawn = Cast<APawn>(GetOwner());
	if (!Pawn || !Pawn->IsLocallyControlled())
	{
		// Everyone else: follow the stream smoothly. It arrives at 20 Hz.
		Offset = FMath::Vector2DInterpTo(Offset, BSFreeAim::Unpack(ReplicatedOffset, HipDeadzone), DeltaTime, 14.f);
		return;
	}

	// Raising the sights shrinks the deadzone. The controller has already used this
	// frame's RotationInput, so hand over what no longer fits directly: a frame's
	// delay here would be a visible nudge of the point of aim.
	const FVector2D Excess = BSFreeAim::Refit(Offset, CurrentDeadzone());
	if (AController* Controller = Excess.IsZero() ? nullptr : Pawn->GetController())
	{
		Controller->SetControlRotation(Controller->GetControlRotation() + FRotator(Excess.Y, Excess.X, 0.0));
	}
	const double Slower = FMath::Sqrt(3.5 / WeaponMass);
	Sway.Step(SwayTarget(DeltaTime), SpringHertz * Slower, SpringDamping, DeltaTime);
	LookThisFrame = FVector2D::ZeroVector;
	SendOffset(DeltaTime);
}

void UBSFreeAimComponent::SendOffset(float DeltaTime)
{
	SinceSent += DeltaTime;
	const uint16 Packed = BSFreeAim::Pack(Offset, HipDeadzone);
	// Unreliable, so say it again now and then: the last packet may be the lost one.
	if (SinceSent < (Packed != LastSent ? 0.05f : 0.5f))
	{
		return;
	}
	SinceSent = 0.f;
	LastSent = Packed;
	if (GetOwner()->HasAuthority())
	{
		ReplicatedOffset = Packed; // A listen server's own player.
	}
	else
	{
		ServerSetOffset(Packed);
	}
}

void UBSFreeAimComponent::ServerSetOffset_Implementation(uint16 Packed)
{
	ReplicatedOffset = Packed;
}

FRotator UBSFreeAimComponent::GetWeaponRotation() const
{
	const FVector2D Total = Offset + Sway.Value;
	return FRotator(Total.Y, Total.X, -Sway.Value.X * 0.6); // Leans a little into the lag.
}

FVector UBSFreeAimComponent::GetAimDirection() const
{
	const APawn* Pawn = Cast<APawn>(GetOwner());
	if (!Pawn)
	{
		return GetOwner()->GetActorForwardVector();
	}
	const FRotator View = Pawn->GetViewRotation();
	const FVector2D Total = Offset + Sway.Value;
	return FRotator(FMath::Clamp(View.Pitch + Total.Y, -89.0, 89.0), View.Yaw + Total.X, 0.0).Vector();
}

bool UBSFreeAimComponent::IsAimPlausible(const FVector& ClaimedDirection) const
{
	const APawn* Pawn = Cast<APawn>(GetOwner());
	const AController* Controller = Pawn ? Pawn->GetController() : nullptr;
	if (!Controller)
	{
		return false;
	}
	// The widest the weapon can be from the view, and a little because the view
	// the server has is a movement packet old.
	const double Limit = HipDeadzone.Size() + MaxLag + StrideSway + BreathSway.Y + 6.0;
	const double Cosine = FVector::DotProduct(
		Controller->GetControlRotation().Vector(), ClaimedDirection.GetSafeNormal());
	return Cosine >= FMath::Cos(FMath::DegreesToRadians(Limit));
}
```

**Firing.** The client sends `ServerFire(FVector_NetQuantize Muzzle, FVector_NetQuantizeNormal Direction)`.
The server checks rate of fire and ammunition, that `Muzzle` is within a metre
of its own idea of it, and `IsAimPlausible(Direction)`. When the last one fails, do
not drop the round: fire it along the server's own view, so a hard flick costs an
honest player accuracy and gains a cheat nothing. Then trace, apply damage, call
`MulticastFlinch` or `MulticastDie`, and report the flight to the stress subsystem.

### 3.2 Stress and the reload it spoils

Stress is the server's. It rises with rounds that pass or land close and with
blasts, holds for a moment, then drains. The owner gets it as one byte.

```cpp
// File: Combat/BSStressComponent.h
#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Subsystems/WorldSubsystem.h"
#include "BSStressComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FBSOnStressChanged, float, Stress);

/** Suppression, 0 calm to 1 overwhelmed. The server decides it; the owner feels it. */
UCLASS(ClassGroup = (Blacksite), meta = (BlueprintSpawnableComponent))
class BLACKSITE_API UBSStressComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UBSStressComponent();

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;
	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	/** Server only. Diminishing: the tenth round past your ear adds less than the first. */
	UFUNCTION(BlueprintCallable, BlueprintAuthorityOnly, Category = "Stress")
	void AddStress(float Amount);

	UFUNCTION(BlueprintPure, Category = "Stress")
	float GetStress() const { return StressByte / 255.f; }

	/** For breathing, heartbeat and the picture. Fires on the server and the owner. */
	UPROPERTY(BlueprintAssignable, Category = "Stress")
	FBSOnStressChanged OnStressChanged;

	/** Seconds after the last scare before it starts to drain, and how fast it then does. */
	UPROPERTY(EditDefaultsOnly, Category = "Stress")
	float HoldSeconds = 1.5f;

	UPROPERTY(EditDefaultsOnly, Category = "Stress")
	float DrainPerSecond = 0.14f;

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;

private:
	UFUNCTION()
	void OnRep_Stress();

	void Publish();

	UPROPERTY(ReplicatedUsing = OnRep_Stress)
	uint8 StressByte = 0;

	/** The server's own value, finer than the byte. */
	float Exact = 0.f;
	float SinceScare = 0.f;
};

/** Tells everyone near a round or a blast about it, without searching the world. */
UCLASS()
class BLACKSITE_API UBSStressSubsystem : public UWorldSubsystem
{
	GENERATED_BODY()

public:
	void Register(UBSStressComponent* Component) { Listeners.AddUnique(Component); }
	void Unregister(UBSStressComponent* Component) { Listeners.Remove(Component); }

	/** Server, once per round, with the segment it actually flew. Weight: 1 for a rifle. */
	void ReportRound(const FVector& Start, const FVector& End, const AActor* Shooter, float Weight) const;

	/** Server, once per explosion. */
	void ReportBlast(const FVector& Origin, float RadiusCm, float Weight) const;

private:
	TArray<TWeakObjectPtr<UBSStressComponent>> Listeners;
};
```

```cpp
// File: Combat/BSStressComponent.cpp
#include "Combat/BSStressComponent.h"

#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "Net/UnrealNetwork.h"

UBSStressComponent::UBSStressComponent()
{
	SetIsReplicatedByDefault(true);
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.bStartWithTickEnabled = false; // Only ticks while there is something to drain.
	PrimaryComponentTick.TickInterval = 0.05f;
}

void UBSStressComponent::BeginPlay()
{
	Super::BeginPlay();
	if (GetOwner()->HasAuthority())
	{
		if (UBSStressSubsystem* Subsystem = GetWorld()->GetSubsystem<UBSStressSubsystem>())
		{
			Subsystem->Register(this);
		}
	}
}

void UBSStressComponent::EndPlay(const EEndPlayReason::Type Reason)
{
	if (UBSStressSubsystem* Subsystem = GetWorld() ? GetWorld()->GetSubsystem<UBSStressSubsystem>() : nullptr)
	{
		Subsystem->Unregister(this);
	}
	Super::EndPlay(Reason);
}

void UBSStressComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME_CONDITION(UBSStressComponent, StressByte, COND_OwnerOnly);
}

void UBSStressComponent::AddStress(float Amount)
{
	if (!GetOwner()->HasAuthority() || Amount <= 0.f)
	{
		return;
	}
	Exact += (1.f - Exact) * FMath::Min(Amount, 1.f);
	SinceScare = 0.f;
	SetComponentTickEnabled(true);
	Publish();
}

void UBSStressComponent::TickComponent(
	float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	SinceScare += DeltaTime;
	if (SinceScare < HoldSeconds)
	{
		return;
	}
	Exact = FMath::Max(0.f, Exact - DrainPerSecond * DeltaTime);
	Publish();
	if (Exact <= 0.f)
	{
		SetComponentTickEnabled(false);
	}
}

void UBSStressComponent::Publish()
{
	const uint8 Next = static_cast<uint8>(FMath::RoundToInt(Exact * 255.f));
	if (Next != StressByte)
	{
		StressByte = Next;
		OnRep_Stress();
	}
}

void UBSStressComponent::OnRep_Stress()
{
	OnStressChanged.Broadcast(GetStress());
}

void UBSStressSubsystem::ReportRound(
	const FVector& Start, const FVector& End, const AActor* Shooter, float Weight) const
{
	constexpr double ReachCm = 250.0;
	for (const TWeakObjectPtr<UBSStressComponent>& Listener : Listeners)
	{
		UBSStressComponent* Component = Listener.Get();
		const APawn* Pawn = Component ? Cast<APawn>(Component->GetOwner()) : nullptr;
		if (!Pawn || Pawn == Shooter)
		{
			continue;
		}
		// The nearest point of the flight covers both the crack of a round going
		// past and the smack of one landing beside you.
		const FVector Ear = Pawn->GetPawnViewLocation();
		const double Miss = FVector::Dist(Ear, FMath::ClosestPointOnSegment(Ear, Start, End));
		if (Miss < ReachCm)
		{
			const double Near = 1.0 - Miss / ReachCm;
			Component->AddStress(static_cast<float>(0.22 * Weight * Near * Near));
		}
	}
}

void UBSStressSubsystem::ReportBlast(const FVector& Origin, float RadiusCm, float Weight) const
{
	for (const TWeakObjectPtr<UBSStressComponent>& Listener : Listeners)
	{
		UBSStressComponent* Component = Listener.Get();
		const AActor* Owner = Component ? Component->GetOwner() : nullptr;
		const double Distance = Owner ? FVector::Dist(Owner->GetActorLocation(), Origin) : RadiusCm;
		if (Distance < RadiusCm)
		{
			Component->AddStress(static_cast<float>(0.8 * Weight * (1.0 - Distance / RadiusCm)));
		}
	}
}
```

**The reload plan.** Pressing _Reload_ makes a small plan: which montage and how
fast. The plan is a pure function of stress, a serial number and a seed, so the
owning client can work it out and start moving at once, and the server works out
the same one a round trip later. The client sends the stress it used; if that is
within reach of the server's figure the server uses it, so a byte in flight never
makes the hands change their mind.

Ammunition runs on server timers from the data asset, not on montage notifies. A
dedicated server may not tick the pose at all. The notifies move the magazine,
which is only for looking at.

| Stress  | Montage                      | Play rate              | What it costs                                                   |
| :------ | :--------------------------- | :--------------------- | :-------------------------------------------------------------- |
| 0 – 0.6 | Calm                         | 1.0                    | nothing                                                         |
| 0.6 – 1 | Frantic, otherwise           | up to 1.2, more varied | faster, and not to be relied on                                 |
| 0.6 – 1 | Fumbled, 25 % rising to 60 % | varied                 | the montage itself is longer: a dropped magazine, a missed well |

```cpp
// File: Weapons/BSReloadTuning.h
#pragma once

#include "CoreMinimal.h"
#include "Engine/DataAsset.h"
#include "BSReloadTuning.generated.h"

class ABSDroppedMagazine;
class UAnimMontage;

UENUM(BlueprintType)
enum class EBSReloadStyle : uint8
{
	Calm,
	Frantic,
	Fumbled
};

/** One way to do it. Times are at play rate 1 and must match the montage's notifies. */
USTRUCT(BlueprintType)
struct FBSReloadVariant
{
	GENERATED_BODY()

	UPROPERTY(EditDefaultsOnly)
	TObjectPtr<UAnimMontage> Montage;

	UPROPERTY(EditDefaultsOnly)
	float MagazineOutSeconds = 0.7f;

	UPROPERTY(EditDefaultsOnly)
	float MagazineInSeconds = 1.6f;

	UPROPERTY(EditDefaultsOnly)
	float TotalSeconds = 2.3f;
};

UCLASS(BlueprintType)
class BLACKSITE_API UBSReloadTuning : public UDataAsset
{
	GENERATED_BODY()

public:
	const FBSReloadVariant& Get(EBSReloadStyle Style) const
	{
		return Style == EBSReloadStyle::Fumbled ? Fumbled : Style == EBSReloadStyle::Frantic ? Frantic : Calm;
	}

	UPROPERTY(EditDefaultsOnly, Category = "Reload")
	FBSReloadVariant Calm;

	UPROPERTY(EditDefaultsOnly, Category = "Reload")
	FBSReloadVariant Frantic;

	UPROPERTY(EditDefaultsOnly, Category = "Reload")
	FBSReloadVariant Fumbled;

	/** Above this the hands stop doing as they are told. */
	UPROPERTY(EditDefaultsOnly, Category = "Stress")
	float StressThreshold = 0.6f;

	/** Chance of a fumble at the threshold and at full stress. */
	UPROPERTY(EditDefaultsOnly, Category = "Stress")
	FVector2D FumbleChance = FVector2D(0.25, 0.6);

	/** Added to the play rate at full stress, and how far either side it may land. */
	UPROPERTY(EditDefaultsOnly, Category = "Stress")
	float Hurry = 0.1f;

	UPROPERTY(EditDefaultsOnly, Category = "Stress")
	float RateVariance = 0.1f;

	UPROPERTY(EditDefaultsOnly, Category = "Magazine")
	int32 MagazineSize = 30;

	UPROPERTY(EditDefaultsOnly, Category = "Magazine")
	TSubclassOf<ABSDroppedMagazine> DroppedMagazine;

	/** On the weapon's mesh: the bone to hide, and where the dropped one appears. */
	UPROPERTY(EditDefaultsOnly, Category = "Magazine")
	FName MagazineBone = TEXT("magazine");
};
```

```cpp
// File: Weapons/BSReloadComponent.h
#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Weapons/BSReloadTuning.h"
#include "BSReloadComponent.generated.h"

class UBSStressComponent;
class USkeletalMeshComponent;

/** One reload, decided: small enough to send, and enough to act it out. */
USTRUCT()
struct FBSReloadPlan
{
	GENERATED_BODY()

	UPROPERTY()
	EBSReloadStyle Style = EBSReloadStyle::Calm;

	/** Play rate, 0.5 to 1.5 over the byte. */
	UPROPERTY()
	uint8 RateByte = 128;

	UPROPERTY()
	uint8 Serial = 0;

	UPROPERTY()
	bool bActive = false;

	float PlayRate() const { return 0.5f + RateByte / 256.f; }

	bool SameMotion(const FBSReloadPlan& Other) const
	{
		return Style == Other.Style && RateByte == Other.RateByte && Serial == Other.Serial;
	}

	/** Pure: the same stress, serial and seed give the same plan on every machine. */
	static FBSReloadPlan Make(uint8 StressByte, uint8 Serial, int32 Seed, const UBSReloadTuning& Tuning);
};

UCLASS(ClassGroup = (Blacksite), meta = (BlueprintSpawnableComponent))
class BLACKSITE_API UBSReloadComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UBSReloadComponent();

	virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const override;

	/** Owning client, from input. */
	UFUNCTION(BlueprintCallable, Category = "Reload")
	void RequestReload();

	/** Server: sprinting, swapping or dying stops it. A magazine already out stays out. */
	UFUNCTION(BlueprintCallable, BlueprintAuthorityOnly, Category = "Reload")
	void CancelReload();

	/** On equip, on every machine: the weapon in hand and how it reloads. */
	UFUNCTION(BlueprintCallable, Category = "Reload")
	void SetWeapon(USkeletalMeshComponent* InWeaponMesh, UBSReloadTuning* InTuning);

	UFUNCTION(BlueprintPure, Category = "Reload")
	bool IsReloading() const { return Plan.bActive || bPredicted; }

	/** From the montage's notifies, on each machine that can see it. */
	void OnMagazineOut();
	void OnMagazineIn();

	UPROPERTY(ReplicatedUsing = OnRep_Ammo, EditDefaultsOnly, BlueprintReadOnly, Category = "Reload")
	int32 Rounds = 30;

	UPROPERTY(Replicated, EditDefaultsOnly, BlueprintReadOnly, Category = "Reload")
	int32 Reserve = 120;

protected:
	virtual void BeginPlay() override;

private:
	UFUNCTION(Server, Reliable)
	void ServerReload(uint8 ClaimedStress);

	UFUNCTION(Client, Reliable)
	void ClientReloadRefused();

	UFUNCTION()
	void OnRep_Plan();

	UFUNCTION()
	void OnRep_Ammo() {}

	bool CanReload() const;
	uint8 StressNow() const;
	void Perform(const FBSReloadPlan& Wanted);
	void StopPerforming();
	void ServerMagazineOut();
	void ServerMagazineIn();
	void ServerDone();

	UPROPERTY(ReplicatedUsing = OnRep_Plan)
	FBSReloadPlan Plan;

	UPROPERTY(Replicated)
	int32 Seed = 0;

	UPROPERTY(Transient)
	TObjectPtr<UBSReloadTuning> Tuning;

	UPROPERTY(Transient)
	TObjectPtr<USkeletalMeshComponent> WeaponMesh;

	UPROPERTY(Transient)
	TObjectPtr<UBSStressComponent> Stress;

	/** What this client started before the server answered. */
	FBSReloadPlan Predicted;
	bool bPredicted = false;

	FTimerHandle OutTimer;
	FTimerHandle InTimer;
	FTimerHandle DoneTimer;
};
```

```cpp
// File: Weapons/BSReloadComponent.cpp
#include "Weapons/BSReloadComponent.h"

#include "Animation/AnimInstance.h"
#include "Animation/AnimMontage.h"
#include "Combat/BSStressComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/World.h"
#include "GameFramework/Character.h"
#include "Net/UnrealNetwork.h"
#include "TimerManager.h"
#include "Weapons/BSDroppedMagazine.h"

FBSReloadPlan FBSReloadPlan::Make(uint8 StressByte, uint8 Serial, int32 Seed, const UBSReloadTuning& Tuning)
{
	FBSReloadPlan Out;
	Out.Serial = Serial;
	Out.bActive = true;

	const float Stress = StressByte / 255.f;
	float Rate = 1.f;
	if (Stress > Tuning.StressThreshold)
	{
		// 0 at the threshold, 1 at full stress: everything below grows from there.
		const float Over = (Stress - Tuning.StressThreshold) / FMath::Max(0.01f, 1.f - Tuning.StressThreshold);
		FRandomStream Hands(static_cast<int32>(HashCombine(static_cast<uint32>(Seed), static_cast<uint32>(Serial))));
		const float Chance = FMath::Lerp(static_cast<float>(Tuning.FumbleChance.X), static_cast<float>(Tuning.FumbleChance.Y), Over);
		Out.Style = Hands.FRand() < Chance ? EBSReloadStyle::Fumbled : EBSReloadStyle::Frantic;
		Rate += Over * (Tuning.Hurry + Hands.FRandRange(-Tuning.RateVariance, Tuning.RateVariance));
	}
	Out.RateByte = static_cast<uint8>(FMath::Clamp(FMath::RoundToInt((Rate - 0.5f) * 256.f), 0, 255));
	return Out;
}

UBSReloadComponent::UBSReloadComponent()
{
	SetIsReplicatedByDefault(true);
	PrimaryComponentTick.bCanEverTick = false;
}

void UBSReloadComponent::BeginPlay()
{
	Super::BeginPlay();
	Stress = GetOwner()->FindComponentByClass<UBSStressComponent>();
	if (GetOwner()->HasAuthority())
	{
		Seed = FMath::Rand();
	}
}

void UBSReloadComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
	Super::GetLifetimeReplicatedProps(OutLifetimeProps);
	DOREPLIFETIME(UBSReloadComponent, Plan);
	DOREPLIFETIME_CONDITION(UBSReloadComponent, Seed, COND_OwnerOnly);
	DOREPLIFETIME_CONDITION(UBSReloadComponent, Rounds, COND_OwnerOnly);
	DOREPLIFETIME_CONDITION(UBSReloadComponent, Reserve, COND_OwnerOnly);
}

void UBSReloadComponent::SetWeapon(USkeletalMeshComponent* InWeaponMesh, UBSReloadTuning* InTuning)
{
	if (GetOwner()->HasAuthority())
	{
		CancelReload();
	}
	WeaponMesh = InWeaponMesh;
	Tuning = InTuning;
}

bool UBSReloadComponent::CanReload() const
{
	return Tuning && !IsReloading() && Reserve > 0 && Rounds < Tuning->MagazineSize;
}

uint8 UBSReloadComponent::StressNow() const
{
	return Stress ? static_cast<uint8>(FMath::RoundToInt(Stress->GetStress() * 255.f)) : 0;
}

void UBSReloadComponent::RequestReload()
{
	if (!CanReload())
	{
		return;
	}
	const uint8 Felt = StressNow();
	if (!GetOwner()->HasAuthority())
	{
		// Move now. The server will reach the same plan from the same inputs.
		Predicted = FBSReloadPlan::Make(Felt, static_cast<uint8>(Plan.Serial + 1), Seed, *Tuning);
		bPredicted = true;
		Perform(Predicted);
	}
	ServerReload(Felt);
}

void UBSReloadComponent::ServerReload_Implementation(uint8 ClaimedStress)
{
	if (!CanReload())
	{
		ClientReloadRefused();
		return;
	}
	// Believe the client's stress while it could be the one we last sent; past
	// that, use our own, and the client corrects itself in OnRep_Plan.
	constexpr int32 Tolerance = 40;
	const uint8 Mine = StressNow();
	const uint8 Used = FMath::Abs(static_cast<int32>(ClaimedStress) - static_cast<int32>(Mine)) <= Tolerance ? ClaimedStress : Mine;
	Plan = FBSReloadPlan::Make(Used, static_cast<uint8>(Plan.Serial + 1), Seed, *Tuning);

	const FBSReloadVariant& Variant = Tuning->Get(Plan.Style);
	const float Rate = Plan.PlayRate();
	FTimerManager& Timers = GetWorld()->GetTimerManager();
	Timers.SetTimer(OutTimer, this, &UBSReloadComponent::ServerMagazineOut, Variant.MagazineOutSeconds / Rate, false);
	Timers.SetTimer(InTimer, this, &UBSReloadComponent::ServerMagazineIn, Variant.MagazineInSeconds / Rate, false);
	Timers.SetTimer(DoneTimer, this, &UBSReloadComponent::ServerDone, Variant.TotalSeconds / Rate, false);

	Perform(Plan); // A listen server's screen. A dedicated one skips it.
}

/** The magazine leaves with whatever was in it. Count your rounds. */
void UBSReloadComponent::ServerMagazineOut()
{
	Rounds = 0;
}

void UBSReloadComponent::ServerMagazineIn()
{
	const int32 Taken = FMath::Min(Tuning->MagazineSize, Reserve);
	Rounds = Taken;
	Reserve -= Taken;
}

void UBSReloadComponent::ServerDone()
{
	Plan.bActive = false;
}

void UBSReloadComponent::CancelReload()
{
	if (!GetOwner()->HasAuthority() || !Plan.bActive)
	{
		return;
	}
	FTimerManager& Timers = GetWorld()->GetTimerManager();
	Timers.ClearTimer(OutTimer);
	Timers.ClearTimer(InTimer);
	Timers.ClearTimer(DoneTimer);
	Plan.bActive = false;
	StopPerforming();
}

void UBSReloadComponent::OnRep_Plan()
{
	const bool bAlreadyMoving = bPredicted && Predicted.SameMotion(Plan);
	bPredicted = false;
	if (!Plan.bActive)
	{
		StopPerforming(); // Finished, when it has already blended out, or cancelled.
	}
	else if (!bAlreadyMoving)
	{
		Perform(Plan);
	}
}

void UBSReloadComponent::ClientReloadRefused_Implementation()
{
	bPredicted = false;
	StopPerforming();
}

void UBSReloadComponent::Perform(const FBSReloadPlan& Wanted)
{
	const ACharacter* Character = Cast<ACharacter>(GetOwner());
	UAnimInstance* Anim = Character ? Character->GetMesh()->GetAnimInstance() : nullptr;
	if (!Anim || !Tuning || IsNetMode(NM_DedicatedServer))
	{
		return;
	}
	if (UAnimMontage* Montage = Tuning->Get(Wanted.Style).Montage)
	{
		// The montage's own blend-in carries the arms over from whatever they
		// were doing; give the frantic one a short blend, 0.08 s.
		Anim->Montage_Play(Montage, Wanted.PlayRate());
	}
}

void UBSReloadComponent::StopPerforming()
{
	const ACharacter* Character = Cast<ACharacter>(GetOwner());
	UAnimInstance* Anim = Character ? Character->GetMesh()->GetAnimInstance() : nullptr;
	if (!Anim || !Tuning)
	{
		return;
	}
	for (const EBSReloadStyle Style : {EBSReloadStyle::Calm, EBSReloadStyle::Frantic, EBSReloadStyle::Fumbled})
	{
		UAnimMontage* Montage = Tuning->Get(Style).Montage;
		if (Montage && Anim->Montage_IsPlaying(Montage))
		{
			Anim->Montage_Stop(0.15f, Montage);
		}
	}
}

/** Every client drops its own. It is scenery: nothing may depend on where it lands. */
void UBSReloadComponent::OnMagazineOut()
{
	UWorld* World = GetWorld();
	if (!World || !WeaponMesh || !Tuning || IsNetMode(NM_DedicatedServer))
	{
		return;
	}
	if (WeaponMesh->IsBoneHiddenByName(Tuning->MagazineBone))
	{
		return; // The last reload was cut short: there is no magazine to drop.
	}
	const FTransform From = WeaponMesh->GetSocketTransform(Tuning->MagazineBone);
	WeaponMesh->HideBoneByName(Tuning->MagazineBone, PBO_None);
	if (!Tuning->DroppedMagazine)
	{
		return;
	}
	FActorSpawnParameters Params;
	Params.Owner = GetOwner();
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (ABSDroppedMagazine* Magazine = World->SpawnActor<ABSDroppedMagazine>(Tuning->DroppedMagazine, From, Params))
	{
		// It leaves along the well, at the speed of the hand and the body.
		const FVector Down = -From.GetUnitAxis(EAxis::Z);
		Magazine->Launch(GetOwner()->GetVelocity() + Down * FMath::FRandRange(90.0, 160.0));
	}
}

void UBSReloadComponent::OnMagazineIn()
{
	if (WeaponMesh && Tuning)
	{
		WeaponMesh->UnHideBoneByName(Tuning->MagazineBone);
	}
}
```

```cpp
// File: Weapons/BSDroppedMagazine.h
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "BSDroppedMagazine.generated.h"

class USoundBase;
class UStaticMeshComponent;

/** A magazine on the floor. Local to each client, collides with the world only. */
UCLASS(Blueprintable)
class BLACKSITE_API ABSDroppedMagazine : public AActor
{
	GENERATED_BODY()

public:
	ABSDroppedMagazine();

	void Launch(const FVector& Velocity);

protected:
	UPROPERTY(VisibleAnywhere, Category = "Magazine")
	TObjectPtr<UStaticMeshComponent> Mesh;

	UPROPERTY(EditDefaultsOnly, Category = "Magazine")
	TObjectPtr<USoundBase> LandSound;

private:
	UFUNCTION()
	void OnHit(UPrimitiveComponent* HitComponent, AActor* OtherActor, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit);

	float LastSoundAt = -1.f;
};
```

```cpp
// File: Weapons/BSDroppedMagazine.cpp
#include "Weapons/BSDroppedMagazine.h"

#include "Components/StaticMeshComponent.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"

ABSDroppedMagazine::ABSDroppedMagazine()
{
	bReplicates = false;
	InitialLifeSpan = 25.f;
	PrimaryActorTick.bCanEverTick = false;

	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	SetRootComponent(Mesh);
	Mesh->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
	Mesh->SetCollisionObjectType(ECC_PhysicsBody);
	// Lands on the world. Never trips a player, stops a round or muffles a sound.
	Mesh->SetCollisionResponseToAllChannels(ECR_Ignore);
	Mesh->SetCollisionResponseToChannel(ECC_WorldStatic, ECR_Block);
	Mesh->SetCollisionResponseToChannel(ECC_WorldDynamic, ECR_Block);
	Mesh->SetSimulatePhysics(true);
	Mesh->SetNotifyRigidBodyCollision(true);
	Mesh->SetUseCCD(true); // Small and quick: without it, it goes through a floor.
	Mesh->SetGenerateOverlapEvents(false);
	Mesh->OnComponentHit.AddDynamic(this, &ABSDroppedMagazine::OnHit);
}

void ABSDroppedMagazine::Launch(const FVector& Velocity)
{
	Mesh->SetPhysicsLinearVelocity(Velocity);
	Mesh->SetPhysicsAngularVelocityInDegrees(FMath::VRand() * FMath::FRandRange(120.0, 420.0));
}

void ABSDroppedMagazine::OnHit(
	UPrimitiveComponent* HitComponent, AActor* OtherActor, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit)
{
	const float Now = static_cast<float>(GetWorld()->GetTimeSeconds());
	const float Knock = static_cast<float>(NormalImpulse.Size()) / FMath::Max(0.05f, Mesh->GetMass());
	if (LandSound && Knock > 40.f && Now - LastSoundAt > 0.12f)
	{
		LastSoundAt = Now;
		UGameplayStatics::PlaySoundAtLocation(this, LandSound, Hit.ImpactPoint, FMath::Clamp(Knock / 300.f, 0.2f, 1.f));
	}
}
```

```cpp
// File: Weapons/BSAnimNotify_Magazine.h
#pragma once

#include "CoreMinimal.h"
#include "Animation/AnimNotifies/AnimNotify.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/Actor.h"
#include "Weapons/BSReloadComponent.h"
#include "BSAnimNotify_Magazine.generated.h"

/** Put one where the magazine leaves the weapon and one where the next goes in. */
UCLASS(meta = (DisplayName = "BS Magazine"))
class BLACKSITE_API UBSAnimNotify_Magazine : public UAnimNotify
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, Category = "Magazine")
	bool bGoingIn = false;

	virtual void Notify(USkeletalMeshComponent* MeshComp, UAnimSequenceBase* Animation, const FAnimNotifyEventReference& EventReference) override
	{
		Super::Notify(MeshComp, Animation, EventReference);
		const AActor* Owner = MeshComp ? MeshComp->GetOwner() : nullptr;
		if (UBSReloadComponent* Reload = Owner ? Owner->FindComponentByClass<UBSReloadComponent>() : nullptr)
		{
			bGoingIn ? Reload->OnMagazineIn() : Reload->OnMagazineOut();
		}
	}
};
```

### 3.3 The character that holds them

```cpp
// File: Characters/BSCharacter.h
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "BSCharacter.generated.h"

class UBSAcousticsComponent;
class UBSBodycamCameraComponent;
class UBSFreeAimComponent;
class UBSHitReactionComponent;
class UBSReloadComponent;
class UBSStressComponent;
class UInputAction;
class UPhysicalAnimationComponent;
struct FInputActionValue;

UCLASS()
class BLACKSITE_API ABSCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ABSCharacter();

	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

protected:
	void Look(const FInputActionValue& Value);
	void Reload();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UBSBodycamCameraComponent> Bodycam;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UBSFreeAimComponent> FreeAim;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UBSStressComponent> Stress;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UBSReloadComponent> ReloadControl;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UPhysicalAnimationComponent> Motors;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UBSHitReactionComponent> HitReaction;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Blacksite")
	TObjectPtr<UBSAcousticsComponent> Acoustics;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> LookAction;

	UPROPERTY(EditDefaultsOnly, Category = "Input")
	TObjectPtr<UInputAction> ReloadAction;

	/** Degrees per unit of mouse movement. */
	UPROPERTY(EditAnywhere, Category = "Input")
	float LookSensitivity = 0.07f;
};
```

```cpp
// File: Characters/BSCharacter.cpp
#include "Characters/BSCharacter.h"

#include "Audio/BSAcousticsComponent.h"
#include "Camera/BSBodycamCameraComponent.h"
#include "Combat/BSHitReactionComponent.h"
#include "Combat/BSStressComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "EnhancedInputComponent.h"
#include "InputAction.h"
#include "InputActionValue.h"
#include "PhysicsEngine/PhysicalAnimationComponent.h"
#include "Weapons/BSFreeAimComponent.h"
#include "Weapons/BSReloadComponent.h"

ABSCharacter::ABSCharacter()
{
	bUseControllerRotationYaw = true; // The torso follows the camera, not the weapon.

	Bodycam = CreateDefaultSubobject<UBSBodycamCameraComponent>(TEXT("Bodycam"));
	Bodycam->SetupAttachment(GetMesh(), TEXT("bodycam"));

	FreeAim = CreateDefaultSubobject<UBSFreeAimComponent>(TEXT("FreeAim"));
	Stress = CreateDefaultSubobject<UBSStressComponent>(TEXT("Stress"));
	ReloadControl = CreateDefaultSubobject<UBSReloadComponent>(TEXT("Reload"));
	Motors = CreateDefaultSubobject<UPhysicalAnimationComponent>(TEXT("Motors"));
	HitReaction = CreateDefaultSubobject<UBSHitReactionComponent>(TEXT("HitReaction"));
	Acoustics = CreateDefaultSubobject<UBSAcousticsComponent>(TEXT("Acoustics"));
}

void ABSCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	if (UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(PlayerInputComponent))
	{
		Input->BindAction(LookAction, ETriggerEvent::Triggered, this, &ABSCharacter::Look);
		Input->BindAction(ReloadAction, ETriggerEvent::Started, this, &ABSCharacter::Reload);
	}
}

void ABSCharacter::Look(const FInputActionValue& Value)
{
	// Everything the mouse does goes to the weapon first; it passes on the rest.
	FreeAim->AddLookInput(Value.Get<FVector2D>() * static_cast<double>(LookSensitivity));
}

void ABSCharacter::Reload()
{
	ReloadControl->RequestReload();
}
```

**In Blueprint.** The C++ holds the rules; Blueprints hold the content and the
cosmetic wiring.

1. `BP_Operator`, from `ABSCharacter`: the mesh and `ABP_Operator`; `MI_PP_Bodycam`
   and `MPC_Bodycam` on _Bodycam_; the sounds, shake and filter preset on
   _Acoustics_; the two input actions.
2. On equip, in `BP_Operator`, on every machine: _Set Weapon_ on _Reload_ with the
   weapon's mesh and its `DA_Reload_` asset, and _Set Weapon Mass_ on _Free Aim_.
3. A timeline of 0.2 s on the aim input drives _Set Ads_ on _Free Aim_.
4. `BP_Weapon`, in the cosmetic fire event that every client runs: play
   `MS_Gunshot` with _Enclosure_ from the shooter's _Get Enclosure_, then call
   _Notify Pressure_ on the **local** player's _Acoustics_.
5. Bind _On Stress Changed_ in `BP_Operator` to the breathing and heartbeat sounds.
6. `ABP_Operator`, in _Blueprint Thread Safe Update Animation_, through property
   access: _Get Weapon Rotation_ to the hand IK, control pitch to the spine, and
   velocity and _Is Falling_ to locomotion and Foot Placement.
7. `AM_Reload_*`: a _BS Magazine_ notify where the magazine leaves and one, with
   _Going In_ ticked, where the next is seated. Copy their times to the data asset.

**Zero HUD.** With no crosshair or counter, the world has to answer the player's
questions:

- _How many rounds?_ Hold _Reload_ to check the magazine: a montage tilts the
  magazine to the camera, and its witness holes are a material parameter set from
  `Rounds`.
- _Where am I hurt?_ Limp, breathing, blood on the sleeve.
- _Am I suppressed?_ `OnStressChanged` drives breath, heartbeat in `SMX_Head`
  and the sway above.
- Keep subtitles, a pause menu and a colour-safe friend marker available as
  options. Zero HUD is a look; being unable to play is not.

## 4. Order of work, and how to know it works

1. **Mesh, socket, camera, lens.** Check: a straight wall edge bows outward at the
   sides and is straight through the centre; turning `Distortion` to 0 and back
   does not move the object under the centre of the screen.
2. **Exposure.** Check: stand in an unlit room for ten seconds; it stays black.
   Walk out; the sky is white for a second or more, then settles.
3. **Free aim.** Check: `net.PktLag 120`, two clients. The owner feels no delay;
   the other sees the barrel wander inside a still torso.
4. **Stress and reload.** Check: with `net.PktLag 200` and `net.PktLoss 5`, reload under
   fire fifty times. The owner's montage must never restart, and `Rounds` must
   agree on both sides every time.
5. **Hits.** Check: twenty rounds into a walking character's arm; the capsule and
   the feet never part from the walk.
6. **Sound.** Check: the same shot from a room, through its wall and from outside
   should be three different sounds with your eyes shut.

Unit-test `BSFreeAimMath.h` and `FBSReloadPlan::Make` with the automation framework;
neither needs a world. The rules worth asserting are the ones written above them.

**Where the time goes**, and what to do about it. These are priorities, not
measurements; profile with `ProfileGPU`, `stat Anim` and Network Insights in your
own scene.

- Lumen and shadows dominate the frame. Everything in the lens pass is one
  full-screen draw; the mosaic multiplies its depth reads, so end the loop at the
  number of faces in use if it shows up.
- Physical animation costs per simulated body: it runs only during a reaction,
  and characters further than 40 m should skip it.
- Dropped magazines: 25 seconds and one body each. Pool them if a firefight
  leaves more than about thirty.
- Free aim sends at most 20 small unreliable calls a second per player, and two
  a second when still.

## What to confirm first

| Item                                                                               | Why                                                                                                                          |
| :--------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- |
| `ViewportUVToSceneTextureUV`, `SceneTextureLookup` in the Custom node              | shader helpers, not a documented API; 14 is _PostProcessInput0_ and 1 is _SceneDepth_                                        |
| `bOverrideAspectRatioAxisConstraint` on the camera component                       | set in the constructor; without it the field is wrong on ultrawide screens                                                   |
| `APlayerController::RotationInput`                                                 | a public member, but one Epic could close; the fallback is `AddYawInput`, which applies the legacy input scale if that is on |
| `USubmixEffectFilterPreset::SetSettings`                                           | in the Synthesis plugin                                                                                                      |
| `ApplyPhysicalAnimationProfileBelow` and the rest of `UPhysicalAnimationComponent` | documented and marked Experimental. `SetStrengthMultiplyer` really is spelled that way                                       |
| Audio Gameplay Volumes                                                             | documented as Beta                                                                                                           |
| Foot Placement node                                                                | in the Animation Warping plugin; use the Control Rig version if yours lacks it                                               |
| Trace channels                                                                     | the code traces `ECC_Visibility`; change it to your `AudioOcclusion` channel once you have made one                          |

Checked against Epic's reference on 29 December 2026:
[`EBlendableLocation`](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/EBlendableLocation),
[`UPhysicalAnimationComponent`](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UPhysicalAnimationComponent),
[`FPhysicalAnimationData`](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/FPhysicalAnimationData),
[`FSoundAttenuationSettings`](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/FSoundAttenuationSettings)
and the [Audio Gameplay Volumes quick start](https://dev.epicgames.com/documentation/en-us/unreal-engine/audio-gameplay-volumes-quick-start).
