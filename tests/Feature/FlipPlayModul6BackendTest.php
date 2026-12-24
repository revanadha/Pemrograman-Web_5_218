<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FlipPlayModul6BackendTest extends TestCase
{
    use RefreshDatabase;

    public function test_cors_headers_allow_configured_frontend_origins(): void
    {
        $this->seed();

        $this->getJson('/api/media', ['Origin' => 'http://127.0.0.1:5500'])
            ->assertStatus(200)
            ->assertHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5500');

        $this->getJson('/api/media', ['Origin' => 'http://localhost:5173'])
            ->assertStatus(200)
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');

        $this->call('OPTIONS', '/api/creator/media', [], [], [], [
            'HTTP_ORIGIN' => 'http://127.0.0.1:5500',
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'Authorization, Content-Type',
        ])
            ->assertStatus(204)
            ->assertHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5500');
    }

    public function test_creator_update_via_post_method_spoofing_preserves_and_replaces_thumbnail(): void
    {
        Storage::fake('public');
        $this->seed();

        $creator = User::where('email', 'creator@flipplay.test')->firstOrFail();
        $creatorToken = auth('api')->login($creator);

        $firstCover = UploadedFile::fake()->image('cover1.png', 400, 400);

        $createResponse = $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Method Spoof Test Anime',
            'type' => 'anime',
            'genre' => 'Action',
            'rating' => 8.4,
            'release_year' => 2025,
            'creator' => 'FlipPlay Studio',
            'total_units' => 12,
            'status' => 'Ongoing',
            'thumbnail' => $firstCover,
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201);
        $mediaId = $createResponse->json('data.id');
        $firstPath = $createResponse->json('data.thumbnail');

        Storage::disk('public')->assertExists($firstPath);

        // Update via POST _method=PATCH without sending a new file
        $preserveResponse = $this->withToken($creatorToken)->post("/api/creator/media/{$mediaId}", [
            '_method' => 'PATCH',
            'rating' => 9.6,
        ], ['Accept' => 'application/json']);

        $preserveResponse->assertStatus(200)
            ->assertJsonPath('data.rating', 9.6)
            ->assertJsonPath('data.thumbnail', $firstPath);

        Storage::disk('public')->assertExists($firstPath);

        // Update via POST _method=PATCH with a new file
        $secondCover = UploadedFile::fake()->image('cover2.jpg', 400, 400);

        $replaceResponse = $this->withToken($creatorToken)->post("/api/creator/media/{$mediaId}", [
            '_method' => 'PATCH',
            'status' => 'Completed',
            'thumbnail' => $secondCover,
        ], ['Accept' => 'application/json']);

        $replaceResponse->assertStatus(200)
            ->assertJsonPath('data.status', 'Completed');

        $secondPath = $replaceResponse->json('data.thumbnail');
        $this->assertNotEquals($firstPath, $secondPath);
        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($secondPath);
    }
}
