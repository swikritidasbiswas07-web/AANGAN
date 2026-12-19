dishes = """Aloo Posto|Bengali|15|22|Potato 300 g,Poppy seeds 4 tbsp,Mustard oil 2 tbsp,Green chilli 2 pieces,Salt 1 tsp|Soak poppy seeds for 15 minutes. Grind with one chilli and a splash of water to a soft paste.|Peel and cube potatoes. Warm mustard oil and sauté the cubes for five minutes without browning.|Fold in paste, salt and half a cup of water. Cover and simmer until tender, about 15 minutes. Finish with a slit chilli.
Shukto|Bengali|20|30|Bitter gourd 1 piece,Plantain 1 piece,Potato 2 pieces,Milk 150 ml,Mustard paste 1 tbsp,Ghee 1 tbsp,Salt 1 tsp|Cut vegetables into batons and fry bitter gourd in ghee. Reserve.|Simmer remaining vegetables in salted water for 20 minutes. Return gourd and stir in mustard and milk over low heat.
Cholar Dal|Bengali|10|35|Chana dal 150 g,Coconut 30 g,Ghee 1 tbsp,Cumin 1 tsp,Sugar 1 tsp,Salt 1 tsp|Rinse dal and pressure cook with salt and 450 ml water until just tender.|Brown coconut in ghee, add cumin and stir into dal with sugar. Simmer five minutes.
Rajma Chawal|Punjabi|15|55|Kidney beans 150 g,Rice 150 g,Tomato 3 pieces,Onion 1 piece,Oil 2 tbsp,Garam masala 1 tsp,Salt 1 tsp|Soak beans overnight, drain, boil vigorously in fresh water for ten minutes then pressure cook until soft.|Brown chopped onion in oil, reduce tomatoes with spices and salt. Simmer with beans for 15 minutes. Serve over steamed rice.
Gujarati Kadhi|Gujarati|10|20|Curd 250 ml,Besan 2 tbsp,Sugar 1 tbsp,Ghee 1 tbsp,Cumin 1 tsp,Salt 1 tsp|Whisk curd, besan, sugar and salt with 400 ml water.|Simmer while stirring for 15 minutes. Finish with cumin fried in ghee.
Dal Makhani|Punjabi|20|90|Black lentils 200 g,Tomato 3 pieces,Butter 40 g,Cream 50 ml,Ginger 10 g,Salt 1 tsp|Soak lentils overnight and pressure cook in fresh water until creamy.|Cook grated ginger and tomatoes in butter. Add salted lentils and simmer slowly for 45 minutes. Stir in cream.
Avial|Kerala|25|20|Carrot 2 pieces,Plantain 1 piece,Yam 150 g,Coconut 80 g,Cumin 1 tsp,Curd 80 ml,Salt 1 tsp|Steam salted vegetable batons until just tender.|Grind coconut and cumin. Fold through vegetables, heat briefly and add curd off heat.
Sambar|Tamil|15|35|Toor dal 100 g,Drumstick 1 piece,Tamarind 15 g,Sambar powder 1 tbsp,Salt 1 tsp|Pressure cook dal with 350 ml water and mash.|Simmer cut drumstick in diluted tamarind pulp with salt and spice powder until soft. Combine with dal and bubble five minutes.
Poha|Maharashtrian|10|12|Flattened rice 150 g,Onion 1 piece,Mustard seeds 1 tsp,Oil 1 tbsp,Turmeric 1 pinch,Lemon 1 piece,Salt 1 tsp|Rinse flakes briefly and drain. Pop mustard seeds in oil and soften chopped onion.|Fold in turmeric, salt and flakes. Steam covered for three minutes. Squeeze lemon over.
Gatte Ki Sabzi|Rajasthani|20|35|Besan 150 g,Curd 200 ml,Oil 2 tbsp,Cumin 1 tsp,Chilli powder 1 tsp,Salt 1 tsp|Knead besan with salt, half the oil and water. Roll into logs, boil for 15 minutes and slice.|Toast cumin in remaining oil. Stir in whisked curd and chilli, then simmer dumplings in gravy.
Masor Tenga|Assamese|15|25|Rohu 300 g,Tomato 3 pieces,Mustard oil 2 tbsp,Lemon 1 piece,Turmeric 1 tsp,Salt 1 tsp|Rub fish with turmeric and salt. Fry in mustard oil and set aside.|Soften tomatoes, add water and simmer fish until cooked through. Finish with lemon.
Khatti Dal|Hyderabadi|15|30|Toor dal 150 g,Tamarind 20 g,Garlic 4 cloves,Cumin 1 tsp,Oil 1 tbsp,Salt 1 tsp|Cook dal with 450 ml water until soft. Mash with salt and strained tamarind water.|Simmer ten minutes and temper with sliced garlic and cumin fried in oil."""
recipes = []
for i, line in enumerate(dishes.splitlines()):
    name, region, prep, cook, items, *steps = line.split("|")
    recipes.append(
        dict(
            name=name,
            region=region,
            prep=int(prep),
            cook=int(cook),
            ingredients=[a.rsplit(" ", 2) for a in items.split(",")],
            steps=steps,
            category="Dal" if "Dal" in name else "Breakfast" if i == 8 else "Main",
            diet="Non-vegetarian" if i == 10 else "Vegetarian",
            requirements="",
            allergy=(
                "Fish"
                if i == 10
                else "Dairy" if i in [1, 2, 4, 5, 6, 9] else "Mustard" if not i else ""
            ),
            servings=2,
            spice="Mild",
            salt="Light",
            oil="Moderate",
            texture="Slightly moist" if not i else "Tender",
            special=(
                "No turmeric. Leave the posto slightly moist. She likes it with gorom bhaat, just the way I make it at home."
                if not i
                else "Serve warm, with the seasoning kept light."
            ),
            photo=f"/art/{i}.webp",
        )
    )
