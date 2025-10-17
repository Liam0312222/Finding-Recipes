// Client-only version: no API calls

document.getElementById("button").addEventListener('click', () => {
    let inputValue = document.getElementById('inputName').value
    if (!inputValue.trim()) { showAlert('Please enter a dish name to search', 'warning'); return; }
    const existingResults = document.getElementById('searchResults');
    if (existingResults) { existingResults.remove(); }
    showLoading();
    const themealdbPromise = fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${inputValue}`).then(r => r.json()).catch(() => ({ meals: [] }));
    Promise.all([themealdbPromise])
        .then(([apiData]) => {
            hideLoading();
            let allRecipes = [];
            if (apiData.meals && apiData.meals.length > 0) { allRecipes = allRecipes.concat(apiData.meals); }
            // Include locally uploaded recipes
            const uploadedRecipes = JSON.parse(localStorage.getItem('uploadedRecipes') || '[]');
            const matchingUploadedRecipes = uploadedRecipes.filter(recipe => 
                recipe.name.toLowerCase().includes(inputValue.toLowerCase())
            );
            const convertedUploadedRecipes = matchingUploadedRecipes.map(recipe => ({
                idMeal: `uploaded_${recipe.id}`,
                strMeal: recipe.name,
                strCategory: 'User Uploaded',
                strArea: 'Local',
                strMealThumb: recipe.image || 'https://via.placeholder.com/300x200?text=No+Image',
                strInstructions: recipe.instructions,
                strIngredient1: (recipe.ingredients || []).join('\n'),
                isUploaded: true,
                cookingTime: recipe.cookingTime,
                servings: recipe.servings
            }));
            allRecipes = allRecipes.concat(convertedUploadedRecipes);
            if (allRecipes.length > 0) { displaySearchResults(allRecipes); }
            else { showAlert('No recipes found for this dish. Try a different search term.', 'info'); }
        })
        .catch(error => { hideLoading(); console.error('Error:', error); showAlert('Error fetching recipes. Please try again.', 'danger'); });
})

document.getElementById("inputName").addEventListener('keypress', (e) => {
    if (e.key === 'Enter') { document.getElementById("button").click(); }
});

function displaySearchResults(meals) {
    const container = document.getElementById('searchResults');
    if (!container) {
        const searchResultsDiv = document.createElement('div');
        searchResultsDiv.id = 'searchResults';
        searchResultsDiv.className = 'row mt-4';
        document.querySelector('.container').appendChild(searchResultsDiv);
    }
    const searchResultsDiv = document.getElementById('searchResults');
    const apiRecipes = meals.filter(meal => !meal.isUploaded).length;
    const uploadedRecipes = meals.filter(meal => meal.isUploaded).length;
    let summaryText = `Search Results (${meals.length} recipes found)`;
    if (uploadedRecipes > 0) { summaryText += ` - ${apiRecipes} from database, ${uploadedRecipes} uploaded`; }
    searchResultsDiv.innerHTML = `<div class="col-12"><h4 class="mb-3">${summaryText}</h4></div>`;
    
    meals.forEach(meal => {
        if (meal.isUploaded) {
            const ingredients = meal.strIngredient1 ? meal.strIngredient1.split('\n').filter(ingredient => ingredient.trim() !== '') : [];
            const instructions = meal.strInstructions ? meal.strInstructions.split('\n').filter(instruction => instruction.trim() !== '') : [];
            const card = document.createElement('div');
            card.className = 'col-md-6 col-lg-4 mb-4';
            card.innerHTML = `
                <div class="card h-100">
                    <div class="card-header bg-success text-white">
                        <i class="bi bi-upload"></i> User Uploaded Recipe
                        <span class="badge bg-warning text-dark float-end">Custom</span>
                    </div>
                    <img src="${meal.strMealThumb}" class="card-img-top" alt="${meal.strMeal}" style="height: 200px; object-fit: cover;">
                    <div class="card-body">
                        <h5 class="card-title">${meal.strMeal}</h5>
                        <p class="card-text">
                            <strong>Category:</strong> ${meal.strCategory}<br>
                            <strong>Area:</strong> ${meal.strArea}<br>
                            <strong>Cooking Time:</strong> ${meal.cookingTime} minutes<br>
                            <strong>Servings:</strong> ${meal.servings}
                        </p>
                        <p class="card-text"><strong>Ingredients:</strong></p>
                        <ul class="small">${ingredients.map(ingredient => `<li>${ingredient}</li>`).join('')}</ul>
                        <hr>
                        <p class="card-text"><strong>Instructions:</strong></p>
                        ${instructions.length > 0 ? 
                            `<ol class="small">${instructions.map(instruction => `<li>${instruction}</li>`).join('')}</ol>` : 
                            `<p class="small text-muted">${meal.strInstructions || 'No instructions available'}</p>`
                        }
                        <div class="d-flex gap-2 mt-3">
                            ${meal.isFromDb ? `
                                <button class="btn btn-danger btn-sm" onclick="deleteDbRecipe(${meal.dbId})" title="Delete Recipe">
                                    <i class="bi bi-trash"></i> Delete
                                </button>
                            ` : `
                                <button class=\"btn btn-warning btn-sm flex-fill\" onclick=\"archiveUploadedRecipe(${meal.idMeal.replace('uploaded_', '')})\" title=\"Archive Recipe\">\n                                    <i class=\"bi bi-archive\"></i> Archive\n                                </button>\n                                <button class=\"btn btn-danger btn-sm\" onclick=\"deleteUploadedRecipe(${meal.idMeal.replace('uploaded_', '')})\" title=\"Delete Recipe\">\n                                    <i class=\"bi bi-trash\"></i> Delete\n                                </button>
                            `}
                        </div>
                    </div>
                </div>
            `;
            searchResultsDiv.appendChild(card);
        } else {
            fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${meal.idMeal}`)
                .then(response => response.json())
                .then(data => {
                    if (data.meals && data.meals[0]) {
                        const detailedMeal = data.meals[0];
                        const ingredients = getIngredients(detailedMeal);
                        const instructions = detailedMeal.strInstructions ? detailedMeal.strInstructions.split('\n').filter(instruction => instruction.trim() !== '') : [];
                        const card = document.createElement('div');
                        card.className = 'col-md-6 col-lg-4 mb-4';
                        card.innerHTML = `<div class="card h-100"><img src="${detailedMeal.strMealThumb}" class="card-img-top" alt="${detailedMeal.strMeal}" style="height: 200px; object-fit: cover;"><div class="card-body"><h5 class="card-title">${detailedMeal.strMeal}</h5><p class="card-text"><strong>Category:</strong> ${detailedMeal.strCategory}</p><p class="card-text"><strong>Area:</strong> ${detailedMeal.strArea}</p><p class="card-text"><strong>Ingredients:</strong></p><ul class="small">${ingredients.map(ingredient => `<li>${ingredient}</li>`).join('')}</ul><hr><p class="card-text"><strong>Instructions:</strong></p>${instructions.length > 0 ? `<ol class="small">${instructions.map(instruction => `<li>${instruction}</li>`).join('')}</ol>` : `<p class="small text-muted">${detailedMeal.strInstructions || 'No instructions available'}</p>`}<div class="d-flex gap-2 mt-3"><button class="btn btn-warning btn-sm flex-fill" onclick="archiveSearchRecipe('${detailedMeal.idMeal}', '${detailedMeal.strMeal}')" title="Archive Recipe"><i class="bi bi-archive"></i> Archive</button><button class="btn btn-danger btn-sm" onclick="deleteSearchRecipe('${detailedMeal.idMeal}', '${detailedMeal.strMeal}')" title="Delete Recipe"><i class="bi bi-trash"></i> Delete</button></div></div></div></div>`;
                        searchResultsDiv.appendChild(card);
                    }
                })
                .catch(error => {
                    console.error('Error fetching detailed recipe:', error);
                    const ingredients = getIngredients(meal);
                    const card = document.createElement('div');
                    card.className = 'col-md-6 col-lg-4 mb-4';
                    card.innerHTML = `<div class="card h-100"><img src="${meal.strMealThumb}" class="card-img-top" alt="${meal.strMeal}" style="height: 200px; object-fit: cover;"><div class="card-body"><h5 class="card-title">${meal.strMeal}</h5><p class="card-text"><strong>Category:</strong> ${meal.strCategory}</p><p class="card-text"><strong>Area:</strong> ${meal.strArea}</p><p class="card-text"><strong>Ingredients:</strong></p><ul class="small">${ingredients.map(ingredient => `<li>${ingredient}</li>`).join('')}</ul><div class="d-flex gap-2 mt-3"><button class="btn btn-warning btn-sm flex-fill" onclick="archiveSearchRecipe('${meal.idMeal}', '${meal.strMeal}')" title="Archive Recipe"><i class="bi bi-archive"></i> Archive</button><button class="btn btn-danger btn-sm" onclick="deleteSearchRecipe('${meal.idMeal}', '${meal.strMeal}')" title="Delete Recipe"><i class="bi bi-trash"></i> Delete</button></div></div></div></div>`;
                    searchResultsDiv.appendChild(card);
                });
        }
    });
    displayArchivedRecipesSection();
}

function archiveSearchRecipe(mealId, mealName) {
    if (confirm(`Are you sure you want to archive "${mealName}"?`)) {
        const recipe = { id: Date.now(), name: mealName, ingredients: [], instructions: 'Recipe details available in search results', cookingTime: 0, servings: 4, image: null, dateAdded: new Date().toLocaleDateString(), archivedDate: new Date().toLocaleDateString(), source: 'Search Result', mealId: mealId };
        let archivedRecipes = JSON.parse(localStorage.getItem('archivedRecipes') || '[]');
        archivedRecipes.push(recipe);
        localStorage.setItem('archivedRecipes', JSON.stringify(archivedRecipes));
        showAlert(`"${mealName}" has been archived!`, 'info');
        displayArchivedRecipesSection();
    }
}

function deleteSearchRecipe(mealId, mealName) {
    if (confirm(`Are you sure you want to delete "${mealName}"? This action cannot be undone.`)) {
        const searchResults = document.getElementById('searchResults');
        if (searchResults) {
            const recipeCards = searchResults.querySelectorAll('.col-md-6, .col-lg-4');
            recipeCards.forEach(card => {
                const title = card.querySelector('.card-title');
                if (title && title.textContent.trim() === mealName.trim()) {
                    card.remove();
                    console.log(`Deleted recipe: ${mealName}`);
                }
            });
        }
        showAlert(`"${mealName}" has been removed from search results!`, 'info');
    }
}

function displayArchivedRecipesSection() {
    const archivedRecipes = JSON.parse(localStorage.getItem('archivedRecipes') || '[]');
    const existingSection = document.getElementById('archivedRecipesSection');
    if (existingSection) { existingSection.remove(); }
    if (archivedRecipes.length > 0) {
        const archivedSection = document.createElement('div');
        archivedSection.id = 'archivedRecipesSection';
        archivedSection.className = 'row mt-5';
        archivedSection.innerHTML = `<div class="col-12"><div class="card"><div class="card-header bg-secondary text-white"><h4><i class="bi bi-archive"></i> Archived Recipes (${archivedRecipes.length})</h4></div><div class="card-body"><div class="row">${archivedRecipes.map(recipe => `<div class="col-md-6 col-lg-4 mb-3"><div class="card border-secondary h-100"><div class="card-body"><h6 class="card-title text-secondary">${recipe.name}</h6><p class="card-text small"><strong>Source:</strong> ${recipe.source}<br><strong>Archived:</strong> ${recipe.archivedDate}</p><div class="d-flex gap-2"><button class="btn btn-success btn-sm flex-fill" onclick="restoreRecipe(${recipe.id})"><i class="bi bi-arrow-clockwise"></i> Restore</button><button class="btn btn-danger btn-sm" onclick="deleteRecipe(${recipe.id}, true)"><i class="bi bi-trash"></i></button></div></div></div></div>`).join('')}</div></div></div></div>`;
        document.querySelector('.container').appendChild(archivedSection);
    }
}

function getIngredients(meal) {
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
        const ingredient = meal[`strIngredient${i}`];
        const measure = meal[`strMeasure${i}`];
        if (ingredient && ingredient.trim() !== '') {
            ingredients.push(`${measure ? measure.trim() : ''} ${ingredient.trim()}`.trim());
        }
    }
    return ingredients;
}

function showLoading() {
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'loading';
    loadingDiv.className = 'text-center mt-3';
    loadingDiv.innerHTML = `<div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading...</span></div><p class="mt-2">Searching for recipes...</p>`;
    document.querySelector('.container').appendChild(loadingDiv);
}

function hideLoading() {
    const loading = document.getElementById('loading');
    if (loading) { loading.remove(); }
}

document.getElementById("recipeUploadForm").addEventListener('submit', function(e) {
    e.preventDefault();
    const recipeName = document.getElementById('recipeName').value;
    const ingredients = document.getElementById('recipeIngredients').value;
    const instructions = document.getElementById('recipeInstructions').value;
    const cookingTime = document.getElementById('cookingTime').value;
    const servings = document.getElementById('servings').value;
    const imageFile = document.getElementById('recipeImage').files[0];
    const ingredientsArray = ingredients.split('\n').filter(ingredient => ingredient.trim() !== '');
    const baseRecipe = { name: recipeName, ingredients: ingredientsArray, instructions: instructions, cookingTime: parseInt(cookingTime), servings: parseInt(servings) };
    if (imageFile) {
        const reader = new FileReader();
        reader.onload = function(ev) {
            const imageDataUrl = ev.target.result;
            createRecipeOnServer({ ...baseRecipe, imageDataUrl });
        };
        reader.readAsDataURL(imageFile);
    } else {
        createRecipeOnServer(baseRecipe);
    }
});

function deleteUploadedRecipe(recipeId) {
    if (confirm('Are you sure you want to delete this uploaded recipe? This action cannot be undone.')) {
        let recipes = JSON.parse(localStorage.getItem('uploadedRecipes') || '[]');
        const recipeIndex = recipes.findIndex(recipe => recipe.id === recipeId);
        if (recipeIndex !== -1) {
            const recipeName = recipes[recipeIndex].name;
            recipes.splice(recipeIndex, 1);
            localStorage.setItem('uploadedRecipes', JSON.stringify(recipes));
            showAlert(`"${recipeName}" has been deleted!`, 'success');
            refreshSearchResults();
        }
    }
}

// No DB delete in client-only mode

function createRecipeOnServer(payload) {
    try {
        const recipe = { id: Date.now(), name: payload.name, ingredients: payload.ingredients, instructions: payload.instructions, cookingTime: payload.cookingTime, servings: payload.servings, image: payload.imageDataUrl || null, dateAdded: new Date().toLocaleDateString() };
        let recipes = JSON.parse(localStorage.getItem('uploadedRecipes') || '[]');
        recipes.push(recipe);
        localStorage.setItem('uploadedRecipes', JSON.stringify(recipes));
        const form = document.getElementById('recipeUploadForm');
        if (form) { form.reset(); }
        showAlert('Recipe uploaded successfully!', 'success');
        const searchInput = document.getElementById('inputName');
        if (searchInput) { searchInput.value = payload.name; document.getElementById('button').click(); }
    } catch (err) {
        console.error('Upload error:', err);
        showAlert('Error uploading recipe locally.', 'danger');
    }
}

function archiveUploadedRecipe(recipeId) {
    if (confirm('Are you sure you want to archive this uploaded recipe?')) {
        let recipes = JSON.parse(localStorage.getItem('uploadedRecipes') || '[]');
        let archivedRecipes = JSON.parse(localStorage.getItem('archivedRecipes') || '[]');
        const recipeIndex = recipes.findIndex(recipe => recipe.id === recipeId);
        if (recipeIndex !== -1) {
            const recipe = recipes[recipeIndex];
            recipe.archivedDate = new Date().toLocaleDateString();
            archivedRecipes.push(recipe);
            recipes.splice(recipeIndex, 1);
            localStorage.setItem('uploadedRecipes', JSON.stringify(recipes));
            localStorage.setItem('archivedRecipes', JSON.stringify(archivedRecipes));
            showAlert('Recipe archived successfully!', 'info');
            refreshSearchResults();
        }
    }
}

function restoreRecipe(recipeId) {
    let recipes = JSON.parse(localStorage.getItem('uploadedRecipes') || '[]');
    let archivedRecipes = JSON.parse(localStorage.getItem('archivedRecipes') || '[]');
    const recipeIndex = archivedRecipes.findIndex(recipe => recipe.id === recipeId);
    if (recipeIndex !== -1) {
        const recipe = archivedRecipes[recipeIndex];
        delete recipe.archivedDate;
        recipes.push(recipe);
        archivedRecipes.splice(recipeIndex, 1);
        localStorage.setItem('uploadedRecipes', JSON.stringify(recipes));
        localStorage.setItem('archivedRecipes', JSON.stringify(archivedRecipes));
        displayArchivedRecipesSection();
        showAlert('Recipe restored successfully!', 'success');
        refreshSearchResults();
    }
}

function deleteRecipe(recipeId, fromArchive = false) {
    if (confirm('Are you sure you want to delete this recipe? This action cannot be undone.')) {
        try {
            if (fromArchive) {
                let archivedRecipes = JSON.parse(localStorage.getItem('archivedRecipes') || '[]');
                const originalLength = archivedRecipes.length;
                archivedRecipes = archivedRecipes.filter(recipe => recipe.id !== recipeId);
                if (archivedRecipes.length < originalLength) {
                    localStorage.setItem('archivedRecipes', JSON.stringify(archivedRecipes));
                    displayArchivedRecipesSection();
                    showAlert('Recipe deleted successfully!', 'info');
                } else {
                    showAlert('Recipe not found in archive.', 'warning');
                }
            } else {
                let recipes = JSON.parse(localStorage.getItem('uploadedRecipes') || '[]');
                const originalLength = recipes.length;
                recipes = recipes.filter(recipe => recipe.id !== recipeId);
                if (recipes.length < originalLength) {
                    localStorage.setItem('uploadedRecipes', JSON.stringify(recipes));
                    showAlert('Recipe deleted successfully!', 'info');
                    refreshSearchResults();
                } else {
                    showAlert('Recipe not found.', 'warning');
                }
            }
        } catch (error) {
            console.error('Error deleting recipe:', error);
            showAlert('Error deleting recipe. Please try again.', 'danger');
        }
    }
}

function refreshSearchResults() {
    const searchResults = document.getElementById('searchResults');
    if (searchResults) {
        const searchInput = document.getElementById('inputName');
        if (searchInput && searchInput.value.trim()) {
            document.getElementById('button').click();
        }
    }
}

function showAlert(message, type) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
    alertDiv.innerHTML = `${message}<button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
    const container = document.querySelector('.container');
    container.insertBefore(alertDiv, container.firstChild);
    setTimeout(() => { if (alertDiv.parentNode) { alertDiv.remove(); } }, 3000);
}