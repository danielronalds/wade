package controllers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"wade/internal/models/remoterepositories"
)

func TestRemoteRepositoryListUsesOneBulkLocalMapping(t *testing.T) {
	repositoryModel := &fakeRepositoriesModel{workspaceIDsByRemote: map[string][]string{
		"example/wade": {"wade", "wade-worktree"},
	}}
	handler := NewRemoteRepositories(
		fakeRemoteRepositoriesModel{items: []remoterepositories.RemoteRepository{
			{ID: "example/uncloned"},
			{ID: "example/wade"},
		}},
		repositoryModel,
	)
	response := httptest.NewRecorder()

	handler.List(response, httptest.NewRequest(http.MethodGet, "/api/v1/remote-repositories", nil))

	if response.Code != http.StatusOK {
		t.Fatalf("status = %d", response.Code)
	}
	if repositoryModel.workspaceMappingCalls != 1 {
		t.Fatalf("mapping calls = %d, want 1", repositoryModel.workspaceMappingCalls)
	}
	var body RemoteRepositoryList
	if err := json.Unmarshal(response.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	want := []remoterepositories.RemoteRepository{
		{ID: "example/uncloned", LocalWorkspaceIDs: []string{}},
		{ID: "example/wade", LocalWorkspaceIDs: []string{"wade", "wade-worktree"}},
	}
	if !reflect.DeepEqual(body.Items, want) {
		t.Fatalf("items = %#v, want %#v", body.Items, want)
	}
}
