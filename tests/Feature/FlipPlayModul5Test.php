<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FlipPlayModul5Test extends TestCase
{
    use RefreshDatabase;

    public function test_register_defaults_to_user_role_even_if_creator_is_sent(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Rina User',
            'email' => 'rina@flipplay.test',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'role' => 'creator',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.email', 'rina@flipplay.test')
            ->assertJsonPath('data.role', 'user')
            ->assertJsonPath('data.membership_tier', 'Regular');

        $this->assertDatabaseHas('users', [
            'email' => 'rina@flipplay.test',
            'role' => 'user',
        ]);
    }

    public function test_register_validation_errors(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => '',
            'email' => 'not-an-email',
            'password' => 'short',
            'password_confirmation' => 'mismatch',
        ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_login_returns_jwt_and_invalid_credentials_return_401(): void
    {
        $this->seed();

        $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'password123',
        ])
            ->assertStatus(200)
            ->assertJsonStructure([
                'message',
                'access_token',
                'token_type',
                'expires_in',
                'user' => ['id', 'name', 'email', 'role'],
            ])
            ->assertJsonPath('user.role', 'creator');

        $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'wrong-password',
        ])->assertStatus(401);
    }

    public function test_me_requires_token_and_returns_authenticated_user(): void
    {
        $this->seed();

        $this->getJson('/api/auth/me')->assertStatus(401);

        $login = $this->postJson('/api/auth/login', [
            'email' => 'kusuma@flipplay.test',
            'password' => 'password123',
        ]);

        $token = $login->json('access_token');

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.email', 'kusuma@flipplay.test')
            ->assertJsonPath('data.role', 'user');
    }

    public function test_logout_invalidates_token_so_it_cannot_be_reused(): void
    {
        $this->seed();

        $login = $this->postJson('/api/auth/login', [
            'email' => 'kusuma@flipplay.test',
            'password' => 'password123',
        ]);

        $token = $login->json('access_token');

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_protected_routes_reject_unauthenticated_and_cross_user_collection_access(): void
    {
        $this->seed();
        $kusuma = User::where('email', 'kusuma@flipplay.test')->firstOrFail();
        $revan = User::where('email', 'revan@flipplay.test')->firstOrFail();
        $media = Media::firstOrFail();

        $this->getJson('/api/users')->assertStatus(401);
        $this->getJson("/api/users/{$kusuma->id}/collection")->assertStatus(401);
        $this->postJson("/api/users/{$kusuma->id}/collection", ['media_id' => $media->id])->assertStatus(401);
        $this->deleteJson("/api/users/{$kusuma->id}/collection/{$media->id}")->assertStatus(401);

        $kusumaToken = auth('api')->login($kusuma);

        $this->withToken($kusumaToken)
            ->getJson('/api/users')
            ->assertStatus(200);

        $this->withToken($kusumaToken)
            ->getJson("/api/users/{$revan->id}/collection")
            ->assertStatus(403);

        $this->withToken($kusumaToken)
            ->postJson("/api/users/{$revan->id}/collection", ['media_id' => $media->id])
            ->assertStatus(403);

        $this->withToken($kusumaToken)
            ->deleteJson("/api/users/{$revan->id}/collection/{$media->id}")
            ->assertStatus(403);
    }

    public function test_creator_studio_allows_creator_and_denies_regular_user_and_guest(): void
    {
        $this->seed();
        $user = User::where('email', 'kusuma@flipplay.test')->firstOrFail();
        $creator = User::where('email', 'creator@flipplay.test')->firstOrFail();
        $media = Media::firstOrFail();

        // Guest (tanpa token) -> 401
        $this->getJson('/api/creator/media')->assertStatus(401);
        $this->postJson('/api/creator/media', [])->assertStatus(401);
        $this->getJson("/api/creator/media/{$media->id}")->assertStatus(401);
        $this->patchJson("/api/creator/media/{$media->id}", [])->assertStatus(401);
        $this->postJson("/api/creator/media/{$media->id}/thumbnail", [])->assertStatus(401);
        $this->deleteJson("/api/creator/media/{$media->id}")->assertStatus(401);

        // Regular user -> 403
        $userToken = auth('api')->login($user);

        $this->withToken($userToken)->getJson('/api/creator/media')->assertStatus(403);
        $this->withToken($userToken)->postJson('/api/creator/media', [
            'title' => 'Blocked Title',
            'type' => 'anime',
            'genre' => 'Action',
            'rating' => 8.0,
            'release_year' => 2024,
            'creator' => 'Studio X',
            'total_units' => 12,
        ])->assertStatus(403);
        $this->withToken($userToken)->getJson("/api/creator/media/{$media->id}")->assertStatus(403);
        $this->withToken($userToken)->patchJson("/api/creator/media/{$media->id}", ['rating' => 9.0])->assertStatus(403);
        $this->withToken($userToken)->postJson("/api/creator/media/{$media->id}/thumbnail", [])->assertStatus(403);
        $this->withToken($userToken)->deleteJson("/api/creator/media/{$media->id}")->assertStatus(403);

        // Creator -> 200 / 201
        $creatorToken = auth('api')->login($creator);

        $this->withToken($creatorToken)->getJson('/api/creator/media')->assertStatus(200);

        $created = $this->withToken($creatorToken)->postJson('/api/creator/media', [
            'title' => 'Creator Original Anime',
            'type' => 'anime',
            'genre' => 'Adventure',
            'rating' => 8.5,
            'release_year' => 2025,
            'creator' => 'FlipPlay Studio',
            'total_units' => 12,
            'status' => 'Ongoing',
        ]);
        $created->assertStatus(201);
        $createdId = $created->json('data.id');

        $this->withToken($creatorToken)->getJson("/api/creator/media/{$createdId}")->assertStatus(200);
        $this->withToken($creatorToken)->patchJson("/api/creator/media/{$createdId}", ['status' => 'Completed'])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'Completed');
        $this->withToken($creatorToken)->deleteJson("/api/creator/media/{$createdId}")->assertStatus(200);
    }

    public function test_creator_can_upload_replace_and_delete_media_thumbnail_on_public_disk(): void
    {
        Storage::fake('public');
        $this->seed();

        $creator = User::where('email', 'creator@flipplay.test')->firstOrFail();
        $creatorToken = auth('api')->login($creator);

        $firstCover = UploadedFile::fake()->image('cover1.png', 400, 400);

        $createResponse = $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Visual Novel Chronicle',
            'type' => 'manga',
            'genre' => 'Drama',
            'rating' => 9.0,
            'release_year' => 2025,
            'creator' => 'Studio FlipPlay',
            'total_units' => 30,
            'status' => 'Ongoing',
            'thumbnail' => $firstCover,
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201);
        $mediaId = $createResponse->json('data.id');
        $firstPath = $createResponse->json('data.thumbnail');
        $firstUrl = $createResponse->json('data.thumbnail_url');

        $this->assertNotNull($firstPath);
        $this->assertStringContainsString('/storage/thumbnails/', $firstUrl);
        Storage::disk('public')->assertExists($firstPath);

        // Replace thumbnail via dedicated endpoint
        $secondCover = UploadedFile::fake()->image('cover2.jpg', 400, 400);

        $uploadResponse = $this->withToken($creatorToken)->post("/api/creator/media/{$mediaId}/thumbnail", [
            'thumbnail' => $secondCover,
        ], ['Accept' => 'application/json']);

        $uploadResponse->assertStatus(200);
        $secondPath = $uploadResponse->json('data.thumbnail');
        $secondUrl = $uploadResponse->json('data.thumbnail_url');

        $this->assertNotEquals($firstPath, $secondPath);
        $this->assertStringContainsString('/storage/thumbnails/', $secondUrl);
        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($secondPath);

        // Delete media removes thumbnail from public disk
        $this->withToken($creatorToken)
            ->deleteJson("/api/creator/media/{$mediaId}")
            ->assertStatus(200);

        Storage::disk('public')->assertMissing($secondPath);
    }

    public function test_thumbnail_upload_rejects_invalid_file_type_and_oversized_file(): void
    {
        Storage::fake('public');
        $this->seed();

        $creator = User::where('email', 'creator@flipplay.test')->firstOrFail();
        $creatorToken = auth('api')->login($creator);
        $media = Media::firstOrFail();

        $invalidFile = UploadedFile::fake()->create('document.pdf', 100, 'application/pdf');

        $this->withToken($creatorToken)->post("/api/creator/media/{$media->id}/thumbnail", [
            'thumbnail' => $invalidFile,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);

        $oversizedImage = UploadedFile::fake()->image('huge.png')->size(3072);

        $this->withToken($creatorToken)->post("/api/creator/media/{$media->id}/thumbnail", [
            'thumbnail' => $oversizedImage,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);
    }

    public function test_unauthenticated_api_request_without_accept_json_returns_401_not_500(): void
    {
        $this->post('/api/creator/media/1/thumbnail', [], ['Accept' => '*/*'])
            ->assertStatus(401)
            ->assertExactJson(['message' => 'Unauthenticated.']);
    }
}
